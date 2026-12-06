export function getTheme() {
  return localStorage.getItem('tezdrop_theme') || 'light';
}

export function applyTheme(theme) {
  localStorage.setItem('tezdrop_theme', theme);
  if (theme === 'dark') {
    document.documentElement.classList.add('dark');
  } else {
    document.documentElement.classList.remove('dark');
  }
}

// Client & Owner local storage helpers
export function getClientId() {
  let id = localStorage.getItem('tezdrop_client_id');
  if (!id) {
    id = 'c_' + Math.random().toString(36).substring(2, 12) + Date.now().toString(36);
    localStorage.setItem('tezdrop_client_id', id);
  }
  return id;
}

export function getSenderName() {
  return localStorage.getItem('tezdrop_sender_name') || '';
}

export function setSenderName(name) {
  localStorage.setItem('tezdrop_sender_name', name);
}

export function getOwnerToken(code) {
  return localStorage.getItem(`tezdrop_owner_${code.toUpperCase()}`) || '';
}

export function getHumanToken() {
  return localStorage.getItem('tezdrop_human_token') || '';
}

export function setHumanToken(token) {
  if (token) localStorage.setItem('tezdrop_human_token', token);
}

export function setOwnerToken(code, token) {
  localStorage.setItem(`tezdrop_owner_${code.toUpperCase()}`, token);
}

export function getRecentRooms() {
  try {
    return JSON.parse(localStorage.getItem('tezdrop_recent_rooms') || '[]');
  } catch {
    return [];
  }
}

export function saveRecentRoom(room) {
  const list = getRecentRooms().filter(r => r.code !== room.code);
  list.unshift({
    code: room.code,
    name: room.name,
    isOwner: Boolean(room.isOwner),
    visitedAt: Date.now()
  });
  localStorage.setItem('tezdrop_recent_rooms', JSON.stringify(list.slice(0, 6)));
}

export function formatBytes(bytes) {
  if (!bytes || bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
}

export function formatTime(ts) {
  const d = new Date(ts);
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function formatRemaining(expiresAt) {
  if (!expiresAt) return 'Doimiy';
  const diff = expiresAt - Date.now();
  if (diff <= 0) return 'O‘chmoqda...';
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${mins} daq qoldi`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} soat qoldi`;
  const days = Math.floor(hours / 24);
  return `${days} kun qoldi`;
}

// Gentle Web Audio notification ding (no external audio file needed)
export function playNotificationSound() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(587.33, ctx.currentTime + 0.15);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.25);
  } catch {
    // Ignore audio autoplay restrictions
  }
}
