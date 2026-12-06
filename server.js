const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const multer = require('multer');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const os = require('os');
const crypto = require('crypto');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*' }
});

const PORT = process.env.PORT || 3000;
const DATA_DIR = path.join(__dirname, 'data');
const UPLOADS_DIR = path.join(__dirname, 'uploads');
const DIST_DIR = path.join(__dirname, 'dist');
const ROOMS_FILE = path.join(DATA_DIR, 'rooms.json');

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });

app.set('trust proxy', 1);
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use('/uploads', (req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (/\.(html?|svg|js|mjs|xml)$/i.test(req.path)) {
    res.setHeader('Content-Disposition', 'attachment');
  }
  next();
}, express.static(UPLOADS_DIR, { dotfiles: 'allow' }));

// --- SECURITY: In-Memory Rate Limiter, Captcha & Human Tokens ---
const rateLimits = new Map();
function createRateLimiter(maxRequests, windowMs, errorMessage) {
  return (req, res, next) => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const key = `${req.route?.path || req.path}:${ip}`;
    const now = Date.now();
    const record = rateLimits.get(key);

    if (!record || record.resetAt <= now) {
      rateLimits.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }

    if (record.count >= maxRequests) {
      return res.status(429).json({ error: errorMessage });
    }
    record.count += 1;
    next();
  };
}

const captchaStore = new Map(); // captchaId -> { answer, expiresAt }
const humanTokens = new Map();  // token -> expiresAt

setInterval(() => {
  const now = Date.now();
  for (const [k, v] of rateLimits.entries()) if (v.resetAt <= now) rateLimits.delete(k);
  for (const [k, v] of captchaStore.entries()) if (v.expiresAt <= now) captchaStore.delete(k);
  for (const [k, v] of humanTokens.entries()) if (v.expiresAt <= now) humanTokens.delete(k);
}, 60000);

function generateSvgCaptcha() {
  const a = Math.floor(Math.random() * 9) + 1;
  const b = Math.floor(Math.random() * 9) + 1;
  const answer = String(a + b);
  const label = `${a} + ${b} = ?`;
  const id = crypto.randomBytes(12).toString('hex');
  captchaStore.set(id, { answer, expiresAt: Date.now() + 5 * 60 * 1000 });

  // Distractor lines & slight rotations so simple bots cannot easily parse
  const lines = Array.from({ length: 5 }, () => {
    const x1 = Math.floor(Math.random() * 160);
    const y1 = Math.floor(Math.random() * 52);
    const x2 = Math.floor(Math.random() * 160);
    const y2 = Math.floor(Math.random() * 52);
    return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#93C5FD" stroke-width="1.5" opacity="0.65"/>`;
  }).join('');

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="52" viewBox="0 0 160 52">
    <rect width="160" height="52" rx="10" fill="#EFF6FF"/>
    ${lines}
    <text x="80" y="34" text-anchor="middle" font-family="monospace" font-size="22" font-weight="bold" fill="#1E40AF" transform="rotate(${Math.floor(Math.random() * 7) - 3}, 80, 26)">${label}</text>
  </svg>`;

  return { id, svg };
}

function issueHumanToken() {
  const token = crypto.randomBytes(20).toString('hex');
  humanTokens.set(token, { expiresAt: Date.now() + 60 * 60 * 1000 }); // 1 hour
  return token;
}

function isValidHuman(req) {
  const token = req.headers['x-human-token'] || '';
  const rec = humanTokens.get(token);
  return Boolean(rec && rec.expiresAt > Date.now());
}

function verifyCaptchaAnswer(captchaId, answer) {
  if (!captchaId || answer === undefined) return false;
  const rec = captchaStore.get(captchaId);
  if (!rec || rec.expiresAt <= Date.now()) return false;
  captchaStore.delete(captchaId); // one-time use
  return String(answer).trim() === rec.answer;
}

function requireHuman(req, res, next) {
  if (isValidHuman(req)) return next();
  return res.status(403).json({
    error: 'Botlardan himoya: Captcha tekshiruvidan o‘ting',
    requiresCaptcha: true
  });
}

function getLocalIp() {
  const interfaces = os.networkInterfaces();
  const candidates = [];
  for (const name of Object.keys(interfaces)) {
    const isVirtual = /vethernet|wsl|hyper-v|virtualbox|vmware|docker|loopback|tailscale/i.test(name);
    for (const iface of interfaces[name]) {
      if (iface.family === 'IPv4' && !iface.internal) {
        const isWifi = /wi-fi|wlan|wireless/i.test(name);
        const isLanIp = iface.address.startsWith('192.168.') || iface.address.startsWith('10.');
        let score = 0;
        if (!isVirtual) score += 10;
        if (isWifi) score += 5;
        if (isLanIp) score += 3;
        candidates.push({ address: iface.address, score });
      }
    }
  }
  candidates.sort((a, b) => b.score - a.score);
  return candidates.length > 0 ? candidates[0].address : 'localhost';
}

let rooms = {};
try {
  if (fs.existsSync(ROOMS_FILE)) {
    rooms = JSON.parse(fs.readFileSync(ROOMS_FILE, 'utf8'));
  }
} catch (e) {
  console.error('Failed to load rooms.json:', e);
  rooms = {};
}

function saveRooms() {
  try {
    fs.writeFileSync(ROOMS_FILE, JSON.stringify(rooms, null, 2));
  } catch (e) {
    console.error('Failed to save rooms.json:', e);
  }
}

function generateRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return rooms[code] ? generateRoomCode() : code;
}

function deleteFileIfExists(filename) {
  if (!filename) return;
  const filePath = path.join(UPLOADS_DIR, path.basename(filename));
  if (fs.existsSync(filePath)) {
    try {
      fs.unlinkSync(filePath);
    } catch (e) {
      console.error('Error deleting file:', filePath, e);
    }
  }
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOADS_DIR),
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + crypto.randomBytes(4).toString('hex');
    const ext = path.extname(file.originalname);
    cb(null, uniqueSuffix + ext);
  }
});
const upload = multer({
  storage,
  limits: { fileSize: 500 * 1024 * 1024 }
});

// Auto-cleanup expired messages every 30 seconds
setInterval(() => {
  const now = Date.now();
  let changed = false;

  for (const code of Object.keys(rooms)) {
    const room = rooms[code];
    const initialLen = room.messages.length;
    const kept = [];

    for (const msg of room.messages) {
      if (msg.expiresAt && msg.expiresAt <= now) {
        if (msg.file && msg.file.filename) {
          deleteFileIfExists(msg.file.filename);
        }
        changed = true;
      } else {
        kept.push(msg);
      }
    }

    if (kept.length !== initialLen) {
      room.messages = kept;
      io.to(code).emit('room:sync', { code });
    }
  }

  if (changed) {
    saveRooms();
  }
}, 30000);

// Keep total uploads folder under 1GB so server disk never fills up
const MAX_TOTAL_UPLOAD_BYTES = 1024 * 1024 * 1024;
function enforceStorageLimit() {
  try {
    const files = fs.readdirSync(UPLOADS_DIR).map(name => {
      const full = path.join(UPLOADS_DIR, name);
      const st = fs.statSync(full);
      return { name, full, size: st.size, mtime: st.mtimeMs };
    });
    let totalSize = files.reduce((acc, f) => acc + f.size, 0);
    if (totalSize <= MAX_TOTAL_UPLOAD_BYTES) return;

    files.sort((a, b) => a.mtime - b.mtime); // oldest first
    for (const f of files) {
      if (totalSize <= MAX_TOTAL_UPLOAD_BYTES) break;
      try {
        fs.unlinkSync(f.full);
        totalSize -= f.size;
      } catch {}
    }
  } catch (e) {
    console.error('Storage limit check error:', e);
  }
}

// Strict privacy filtering on server
function getVisibleMessages(room, ownerToken, clientId) {
  const isOwner = Boolean(ownerToken && ownerToken === room.ownerToken);
  if (room.settings.privacyMode === 'dropbox' && !isOwner) {
    return room.messages.filter(m => m.senderId === clientId);
  }
  return room.messages;
}

// Emit new message ONLY to authorized sockets in the room
function broadcastNewMessage(room, message) {
  const roomSockets = io.sockets.adapter.rooms.get(room.code);
  if (!roomSockets) return;

  for (const socketId of roomSockets) {
    const sock = io.sockets.sockets.get(socketId);
    if (!sock) continue;

    if (room.settings.privacyMode === 'dropbox') {
      const isOwner = Boolean(sock.data.ownerToken && sock.data.ownerToken === room.ownerToken);
      const isSender = Boolean(sock.data.clientId && sock.data.clientId === message.senderId);
      if (!isOwner && !isSender) {
        continue;
      }
    }
    sock.emit('message:new', { message });
  }
}

app.get('/api/info', (req, res) => {
  const localIp = getLocalIp();
  res.json({
    localIp,
    port: PORT,
    networkUrl: `http://${localIp}:${PORT}`
  });
});

app.get('/api/captcha', createRateLimiter(30, 60000, 'Juda ko‘p so‘rov'), (req, res) => {
  res.json(generateSvgCaptcha());
});

app.post('/api/captcha/verify', createRateLimiter(20, 60000, 'Juda ko‘p urinish'), (req, res) => {
  const { captchaId, answer, hp } = req.body || {};
  if (hp) return res.status(400).json({ error: 'Bot aniqlandi' });

  if (!verifyCaptchaAnswer(captchaId, answer)) {
    return res.status(400).json({ error: 'Captcha javobi noto‘g‘ri yoki eskirgan' });
  }
  const humanToken = issueHumanToken();
  res.json({ humanToken });
});

app.post('/api/rooms', createRateLimiter(6, 60000, '1 daqiqada 6 tadan ortiq xona ochish mumkin emas'), (req, res) => {
  const { name, retentionHours = 24, privacyMode = 'public', pin = '', captchaId, captchaAnswer, hp } = req.body || {};
  if (hp) return res.status(400).json({ error: 'Bot aniqlandi' });

  let humanToken = req.headers['x-human-token'] || '';
  if (!isValidHuman(req)) {
    if (!verifyCaptchaAnswer(captchaId, captchaAnswer)) {
      return res.status(403).json({ error: 'Captcha javobi noto‘g‘ri', requiresCaptcha: true });
    }
    humanToken = issueHumanToken();
  }

  // Enforce max 500 rooms limit to protect memory/disk
  const roomCodes = Object.keys(rooms);
  if (roomCodes.length >= 500) {
    roomCodes.sort((a, b) => (rooms[a].createdAt || 0) - (rooms[b].createdAt || 0));
    const oldestCode = roomCodes[0];
    for (const m of rooms[oldestCode].messages || []) {
      if (m.file?.filename) deleteFileIfExists(m.file.filename);
    }
    delete rooms[oldestCode];
  }

  const code = generateRoomCode();
  const ownerToken = crypto.randomBytes(16).toString('hex');

  rooms[code] = {
    code,
    name: (name || '').trim() || `Xona #${code}`,
    ownerToken,
    createdAt: Date.now(),
    settings: {
      retentionHours: Number(retentionHours),
      privacyMode: privacyMode === 'dropbox' ? 'dropbox' : 'public',
      pin: (pin || '').trim(),
      isLocked: false
    },
    messages: []
  };

  saveRooms();
  res.json({
    code,
    name: rooms[code].name,
    ownerToken,
    humanToken,
    settings: {
      retentionHours: rooms[code].settings.retentionHours,
      privacyMode: rooms[code].settings.privacyMode,
      isLocked: rooms[code].settings.isLocked,
      hasPin: Boolean(rooms[code].settings.pin)
    }
  });
});

app.get('/api/rooms/:code', createRateLimiter(40, 60000, 'Juda ko‘p urinish, biroz kuting'), (req, res) => {
  const code = req.params.code.toUpperCase();
  const room = rooms[code];
  if (!room) {
    return res.status(404).json({ error: 'Xona topilmadi' });
  }

  const ownerToken = req.headers['x-owner-token'] || '';
  const clientId = req.headers['x-client-id'] || '';
  const pin = req.headers['x-room-pin'] || '';
  const isOwner = Boolean(ownerToken && ownerToken === room.ownerToken);

  if (room.settings.pin && !isOwner && pin !== room.settings.pin) {
    return res.status(403).json({
      error: 'PIN kod talab qilinadi',
      requiresPin: true,
      name: room.name,
      code: room.code
    });
  }

  const messages = getVisibleMessages(room, ownerToken, clientId);

  res.json({
    code: room.code,
    name: room.name,
    createdAt: room.createdAt,
    isOwner,
    settings: {
      retentionHours: room.settings.retentionHours,
      privacyMode: room.settings.privacyMode,
      isLocked: room.settings.isLocked,
      hasPin: Boolean(room.settings.pin)
    },
    messages
  });
});

app.patch('/api/rooms/:code/settings', (req, res) => {
  const code = req.params.code.toUpperCase();
  const room = rooms[code];
  if (!room) return res.status(404).json({ error: 'Xona topilmadi' });

  const ownerToken = req.headers['x-owner-token'] || '';
  if (!ownerToken || ownerToken !== room.ownerToken) {
    return res.status(403).json({ error: 'Faqat xona egasi sozlamalarni o‘zgartira oladi' });
  }

  const { name, retentionHours, privacyMode, isLocked, pin } = req.body || {};
  if (name !== undefined && name.trim()) room.name = name.trim();
  if (retentionHours !== undefined) room.settings.retentionHours = Number(retentionHours);
  if (privacyMode === 'public' || privacyMode === 'dropbox') room.settings.privacyMode = privacyMode;
  if (typeof isLocked === 'boolean') room.settings.isLocked = isLocked;
  if (pin !== undefined) room.settings.pin = String(pin).trim();

  saveRooms();
  io.to(code).emit('room:sync', { code });
  res.json({ ok: true, settings: room.settings, name: room.name });
});

app.delete('/api/rooms/:code/messages', (req, res) => {
  const code = req.params.code.toUpperCase();
  const room = rooms[code];
  if (!room) return res.status(404).json({ error: 'Xona topilmadi' });

  const ownerToken = req.headers['x-owner-token'] || '';
  if (!ownerToken || ownerToken !== room.ownerToken) {
    return res.status(403).json({ error: 'Faqat xona egasi tozalay oladi' });
  }

  for (const msg of room.messages) {
    if (msg.file && msg.file.filename) {
      deleteFileIfExists(msg.file.filename);
    }
  }
  room.messages = [];
  saveRooms();
  io.to(code).emit('room:sync', { code });
  res.json({ ok: true });
});

// Delete entire room permanently (owner only)
app.delete('/api/rooms/:code', (req, res) => {
  const code = req.params.code.toUpperCase();
  const room = rooms[code];
  if (!room) return res.status(404).json({ error: 'Xona topilmadi' });

  const ownerToken = req.headers['x-owner-token'] || '';
  if (!ownerToken || ownerToken !== room.ownerToken) {
    return res.status(403).json({ error: 'Faqat xona egasi xonani o‘chira oladi' });
  }

  for (const msg of room.messages) {
    if (msg.file && msg.file.filename) {
      deleteFileIfExists(msg.file.filename);
    }
  }

  delete rooms[code];
  saveRooms();
  io.to(code).emit('room:deleted', { code });
  res.json({ ok: true });
});

app.post('/api/rooms/:code/text', createRateLimiter(30, 60000, 'Juda tez xabar yuboryapsiz, biroz kuting'), requireHuman, (req, res) => {
  const code = req.params.code.toUpperCase();
  const room = rooms[code];
  if (!room) return res.status(404).json({ error: 'Xona topilmadi' });

  const ownerToken = req.headers['x-owner-token'] || '';
  const isOwner = Boolean(ownerToken && ownerToken === room.ownerToken);
  if (room.settings.isLocked && !isOwner) {
    return res.status(403).json({ error: 'Xona egasi tomonidan vaqtincha yopilgan' });
  }

  const { text, senderName, senderId, type = 'text', burnAfterRead = false } = req.body || {};
  if (!text || !text.trim()) {
    return res.status(400).json({ error: 'Matn bo‘sh bo‘lishi mumkin emas' });
  }

  const now = Date.now();
  const retentionMs = room.settings.retentionHours > 0 ? room.settings.retentionHours * 3600 * 1000 : null;

  const message = {
    id: crypto.randomBytes(8).toString('hex'),
    senderName: (senderName || '').trim() || 'Mehmon',
    senderId: senderId || 'anon',
    isOwnerMessage: isOwner,
    type: type === 'code' ? 'code' : 'text',
    text: text.trim(),
    burnAfterRead: Boolean(burnAfterRead),
    createdAt: now,
    expiresAt: retentionMs ? now + retentionMs : null
  };

  room.messages.push(message);
  saveRooms();
  broadcastNewMessage(room, message);
  res.json({ message });
});

app.post('/api/rooms/:code/upload', createRateLimiter(15, 60000, '1 daqiqada juda ko‘p fayl yuklandi'), requireHuman, upload.array('files', 10), (req, res) => {
  const code = req.params.code.toUpperCase();
  const room = rooms[code];
  if (!room) return res.status(404).json({ error: 'Xona topilmadi' });

  const ownerToken = req.headers['x-owner-token'] || '';
  const isOwner = Boolean(ownerToken && ownerToken === room.ownerToken);
  if (room.settings.isLocked && !isOwner) {
    return res.status(403).json({ error: 'Xona egasi tomonidan vaqtincha yopilgan' });
  }

  if (!req.files || req.files.length === 0) {
    return res.status(400).json({ error: 'Fayl tanlanmadi' });
  }

  const { senderName, senderId, caption = '', burnAfterRead = 'false' } = req.body || {};
  const now = Date.now();
  const retentionMs = room.settings.retentionHours > 0 ? room.settings.retentionHours * 3600 * 1000 : null;
  const createdMessages = [];

  for (const file of req.files) {
    const originalName = Buffer.from(file.originalname, 'latin1').toString('utf8');
    const isImage = file.mimetype.startsWith('image/');
    const message = {
      id: crypto.randomBytes(8).toString('hex'),
      senderName: (senderName || '').trim() || 'Mehmon',
      senderId: senderId || 'anon',
      isOwnerMessage: isOwner,
      type: isImage ? 'image' : 'file',
      text: caption.trim(),
      file: {
        originalName,
        filename: file.filename,
        size: file.size,
        mimetype: file.mimetype,
        url: `/uploads/${file.filename}`
      },
      burnAfterRead: burnAfterRead === 'true',
      createdAt: now,
      expiresAt: retentionMs ? now + retentionMs : null
    };
    room.messages.push(message);
    createdMessages.push(message);
    broadcastNewMessage(room, message);
  }

  saveRooms();
  enforceStorageLimit();
  res.json({ messages: createdMessages });
});

app.post('/api/rooms/:code/messages/:msgId/burn', (req, res) => {
  const code = req.params.code.toUpperCase();
  const room = rooms[code];
  if (!room) return res.status(404).json({ error: 'Xona topilmadi' });

  const idx = room.messages.findIndex(m => m.id === req.params.msgId);
  if (idx === -1) return res.status(404).json({ error: 'Xabar topilmadi' });

  const msg = room.messages[idx];
  if (msg.file && msg.file.filename) {
    deleteFileIfExists(msg.file.filename);
  }
  room.messages.splice(idx, 1);
  saveRooms();
  io.to(code).emit('room:sync', { code });
  res.json({ ok: true });
});

app.patch('/api/rooms/:code/messages/:msgId/printed', (req, res) => {
  const code = req.params.code.toUpperCase();
  const room = rooms[code];
  if (!room) return res.status(404).json({ error: 'Xona topilmadi' });

  const ownerToken = req.headers['x-owner-token'] || '';
  if (!ownerToken || ownerToken !== room.ownerToken) {
    return res.status(403).json({ error: 'Faqat xona egasi belgilay oladi' });
  }

  const msg = room.messages.find(m => m.id === req.params.msgId);
  if (!msg) return res.status(404).json({ error: 'Xabar topilmadi' });

  msg.printed = !msg.printed;
  saveRooms();
  io.to(code).emit('room:sync', { code });
  res.json({ ok: true, printed: msg.printed });
});

app.delete('/api/rooms/:code/messages/:msgId', (req, res) => {
  const code = req.params.code.toUpperCase();
  const room = rooms[code];
  if (!room) return res.status(404).json({ error: 'Xona topilmadi' });

  const ownerToken = req.headers['x-owner-token'] || '';
  const clientId = req.headers['x-client-id'] || '';
  const isOwner = Boolean(ownerToken && ownerToken === room.ownerToken);

  const idx = room.messages.findIndex(m => m.id === req.params.msgId);
  if (idx === -1) return res.status(404).json({ error: 'Xabar topilmadi' });

  const msg = room.messages[idx];
  if (!isOwner && msg.senderId !== clientId) {
    return res.status(403).json({ error: 'Ruxsat yo‘q' });
  }

  if (msg.file && msg.file.filename) {
    deleteFileIfExists(msg.file.filename);
  }
  room.messages.splice(idx, 1);
  saveRooms();
  io.to(code).emit('room:sync', { code });
  res.json({ ok: true });
});

const roomOnlineCounts = {};

io.on('connection', (socket) => {
  let currentRoom = null;

  socket.on('room:join', (payload) => {
    const code = typeof payload === 'string' ? payload : payload?.code;
    const ownerToken = typeof payload === 'object' ? payload?.ownerToken || '' : '';
    const clientId = typeof payload === 'object' ? payload?.clientId || '' : '';
    if (!code) return;

    const upperCode = String(code).toUpperCase();
    if (currentRoom) {
      socket.leave(currentRoom);
      roomOnlineCounts[currentRoom] = Math.max(0, (roomOnlineCounts[currentRoom] || 1) - 1);
      io.to(currentRoom).emit('room:online', roomOnlineCounts[currentRoom]);
    }
    currentRoom = upperCode;
    socket.data.ownerToken = ownerToken;
    socket.data.clientId = clientId;
    socket.join(upperCode);
    roomOnlineCounts[upperCode] = (roomOnlineCounts[upperCode] || 0) + 1;
    io.to(upperCode).emit('room:online', roomOnlineCounts[upperCode]);
  });

  socket.on('disconnect', () => {
    if (currentRoom) {
      roomOnlineCounts[currentRoom] = Math.max(0, (roomOnlineCounts[currentRoom] || 1) - 1);
      io.to(currentRoom).emit('room:online', roomOnlineCounts[currentRoom]);
    }
  });
});

if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR, { dotfiles: 'allow' }));
  app.get('/{*splat}', (req, res) => {
    res.sendFile(path.join(DIST_DIR, 'index.html'), { dotfiles: 'allow' });
  });
}

server.timeout = 10 * 60 * 1000;
server.listen(PORT, '0.0.0.0', () => {
  const localIp = getLocalIp();
  console.log(`\n🚀 TezDrop server ishga tushdi!`);
  console.log(`   Lokal:   http://localhost:${PORT}`);
  console.log(`   Tarmoq:  http://${localIp}:${PORT}\n`);
});
