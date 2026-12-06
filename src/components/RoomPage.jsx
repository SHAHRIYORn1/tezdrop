import React, { useState, useEffect, useRef, useCallback } from 'react';
import { io } from 'socket.io-client';
import { QRCodeSVG } from 'qrcode.react';
import JSZip from 'jszip';
import {
  ArrowLeft, QrCode, Settings, Volume2, VolumeX, Copy, Check,
  Download, Trash2, Send, Paperclip, Code2, Flame, Lock, Unlock,
  Shield, Clock, X, FileText, Image as ImageIcon, UploadCloud,
  Printer, Eye, Users, Archive, CheckCircle2, Sun, Moon, RefreshCw
} from 'lucide-react';
import {
  getClientId, getSenderName, setSenderName, getOwnerToken, getHumanToken, setHumanToken,
  saveRecentRoom, formatBytes, formatTime, formatRemaining, playNotificationSound
} from '../utils';

export default function RoomPage({ code, onBack, theme, onToggleTheme }) {
  const clientId = useRef(getClientId()).current;
  const ownerToken = useRef(getOwnerToken(code)).current;
  const socketRef = useRef(null);
  const fileInputRef = useRef(null);
  const chatEndRef = useRef(null);

  const [room, setRoom] = useState(null);
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [requiresPin, setRequiresPin] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [activePin, setActivePin] = useState('');

  const [onlineCount, setOnlineCount] = useState(1);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [networkBaseUrl, setNetworkBaseUrl] = useState('');

  const [senderName, setLocalSenderName] = useState(getSenderName() || '');
  const [text, setText] = useState('');
  const [isCodeMode, setIsCodeMode] = useState(false);
  const [burnAfterRead, setBurnAfterRead] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [zipping, setZipping] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const [showQrModal, setShowQrModal] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [confirmAction, setConfirmAction] = useState(null); // 'clear' | 'delete'
  const [previewImage, setPreviewImage] = useState(null);
  const [copiedId, setCopiedId] = useState(null);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [toast, setToast] = useState('');
  const [captchaModal, setCaptchaModal] = useState(null); // { id, svg }
  const [captchaAnswer, setCaptchaAnswer] = useState('');
  const [captchaError, setCaptchaError] = useState('');

  const [editName, setEditName] = useState('');
  const [editRetention, setEditRetention] = useState(24);
  const [editPrivacy, setEditPrivacy] = useState('public');
  const [editLocked, setEditLocked] = useState(false);
  const [editPin, setEditPin] = useState('');

  const showToast = useCallback((msg) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? '' : prev));
    }, 2800);
  }, []);

  useEffect(() => {
    fetch('/api/info')
      .then(r => r.json())
      .then(data => {
        if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
          const port = window.location.port || data.port;
          setNetworkBaseUrl(`http://${data.localIp}:${port}`);
        } else {
          setNetworkBaseUrl(window.location.origin);
        }
      })
      .catch(() => setNetworkBaseUrl(window.location.origin));
  }, []);

  const fetchRoom = useCallback(async (pinToUse = activePin) => {
    try {
      const res = await fetch(`/api/rooms/${code}`, {
        headers: {
          'x-owner-token': ownerToken,
          'x-client-id': clientId,
          'x-room-pin': pinToUse
        }
      });
      const data = await res.json();
      if (res.status === 403 && data.requiresPin) {
        setRequiresPin(true);
        setLoading(false);
        return;
      }
      if (!res.ok) {
        setError(data.error || 'Xona topilmadi');
        setLoading(false);
        return;
      }

      setRequiresPin(false);
      setRoom(data);
      setMessages(data.messages || []);
      setEditName(data.name);
      setEditRetention(data.settings.retentionHours);
      setEditPrivacy(data.settings.privacyMode);
      setEditLocked(data.settings.isLocked);
      saveRecentRoom({ code: data.code, name: data.name, isOwner: data.isOwner });
      setLoading(false);
    } catch {
      setError('Server bilan aloqa uzildi');
      setLoading(false);
    }
  }, [code, ownerToken, clientId, activePin]);

  useEffect(() => {
    fetchRoom();
  }, [fetchRoom]);

  useEffect(() => {
    const socket = io();
    socketRef.current = socket;

    socket.emit('room:join', { code, ownerToken, clientId });

    socket.on('room:online', (count) => {
      setOnlineCount(count);
    });

    socket.on('message:new', ({ message }) => {
      const isMine = message.senderId === clientId;
      setMessages(prev => {
        if (prev.some(m => m.id === message.id)) return prev;
        return [...prev, message];
      });
      if (!isMine && soundEnabled) {
        playNotificationSound();
      }
    });

    socket.on('room:sync', () => {
      fetchRoom();
    });

    socket.on('room:deleted', () => {
      setError('Bu xona egasi tomonidan o‘chirib tashlangan');
      setRoom(null);
    });

    return () => {
      socket.disconnect();
    };
  }, [code, clientId, ownerToken, soundEnabled, fetchRoom]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const handleNameChange = (val) => {
    setLocalSenderName(val);
    setSenderName(val);
  };

  const openCaptchaModal = useCallback(async () => {
    try {
      const r = await fetch('/api/captcha');
      const d = await r.json();
      setCaptchaModal(d);
      setCaptchaAnswer('');
      setCaptchaError('');
    } catch {
      showToast('Captcha yuklashda xatolik');
    }
  }, [showToast]);

  const handleVerifyCaptcha = async (e) => {
    e.preventDefault();
    if (!captchaModal) return;
    const res = await fetch('/api/captcha/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ captchaId: captchaModal.id, answer: captchaAnswer })
    });
    const data = await res.json();
    if (!res.ok) {
      setCaptchaError(data.error || 'Noto‘g‘ri javob');
      openCaptchaModal();
      return;
    }
    setHumanToken(data.humanToken);
    setCaptchaModal(null);
    showToast('Tasdiqlandi! Endi yuborishingiz mumkin');
  };

  const handleSendText = async (e) => {
    e?.preventDefault();
    if (!text.trim()) return;
    try {
      const res = await fetch(`/api/rooms/${code}/text`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-owner-token': ownerToken,
          'x-human-token': getHumanToken()
        },
        body: JSON.stringify({
          text,
          senderName: senderName || 'Mehmon',
          senderId: clientId,
          type: isCodeMode ? 'code' : 'text',
          burnAfterRead
        })
      });
      const data = await res.json();
      if (res.status === 403 && data.requiresCaptcha) {
        openCaptchaModal();
        return;
      }
      if (!res.ok) {
        showToast(data.error || 'Xabar yuborishda xatolik');
        return;
      }
      setText('');
      setIsCodeMode(false);
      setBurnAfterRead(false);
    } catch {
      showToast('Serverga ulanib bo‘lmadi');
    }
  };

  const uploadFiles = (fileList) => {
    if (!fileList || fileList.length === 0) return;
    setUploading(true);
    setUploadProgress(0);

    const formData = new FormData();
    for (const f of fileList) {
      formData.append('files', f);
    }
    formData.append('senderName', senderName || 'Mehmon');
    formData.append('senderId', clientId);
    formData.append('caption', text.trim());
    formData.append('burnAfterRead', String(burnAfterRead));

    const xhr = new XMLHttpRequest();
    xhr.open('POST', `/api/rooms/${code}/upload`);
    if (ownerToken) {
      xhr.setRequestHeader('x-owner-token', ownerToken);
    }
    const hToken = getHumanToken();
    if (hToken) {
      xhr.setRequestHeader('x-human-token', hToken);
    }

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        const percent = Math.round((event.loaded / event.total) * 100);
        setUploadProgress(percent);
      }
    };

    xhr.onload = () => {
      setUploading(false);
      setUploadProgress(0);
      if (fileInputRef.current) fileInputRef.current.value = '';

      if (xhr.status >= 200 && xhr.status < 300) {
        setText('');
        setBurnAfterRead(false);
        showToast('Fayl muvaffaqiyatli yuborildi');
      } else {
        try {
          const err = JSON.parse(xhr.responseText);
          if (xhr.status === 403 && err.requiresCaptcha) {
            openCaptchaModal();
            return;
          }
          showToast(err.error || 'Fayl yuklashda xatolik');
        } catch {
          showToast('Fayl yuklashda xatolik');
        }
      }
    };

    xhr.onerror = () => {
      setUploading(false);
      setUploadProgress(0);
      if (fileInputRef.current) fileInputRef.current.value = '';
      showToast('Tarmoq xatoligi yuz berdi');
    };

    xhr.send(formData);
  };

  const handlePaste = (e) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    const files = [];
    for (const item of items) {
      if (item.kind === 'file') {
        const f = item.getAsFile();
        if (f) files.push(f);
      }
    }
    if (files.length > 0) {
      e.preventDefault();
      uploadFiles(files);
    }
  };

  const handleCopy = (id, content, isBurn) => {
    navigator.clipboard.writeText(content);
    setCopiedId(id);
    showToast('Nusxalandi');
    setTimeout(() => setCopiedId(null), 2000);
    if (isBurn) {
      setTimeout(() => burnMessage(id), 800);
    }
  };

  const burnMessage = async (msgId) => {
    await fetch(`/api/rooms/${code}/messages/${msgId}/burn`, { method: 'POST' });
  };

  const deleteMessage = async (msgId) => {
    await fetch(`/api/rooms/${code}/messages/${msgId}`, {
      method: 'DELETE',
      headers: {
        'x-owner-token': ownerToken,
        'x-client-id': clientId
      }
    });
    showToast('Xabar o‘chirildi');
  };

  const togglePrinted = async (msgId) => {
    const res = await fetch(`/api/rooms/${code}/messages/${msgId}/printed`, {
      method: 'PATCH',
      headers: { 'x-owner-token': ownerToken }
    });
    if (res.ok) {
      const data = await res.json();
      showToast(data.printed ? 'Chop etildi deb belgilandi' : 'Belgi olib tashlandi');
    }
  };

  const handleDownloadAllZip = async () => {
    const fileMsgs = messages.filter(m => m.file && m.file.url);
    if (fileMsgs.length === 0) return;

    setZipping(true);
    try {
      const zip = new JSZip();
      for (const m of fileMsgs) {
        const resp = await fetch(m.file.url);
        if (resp.ok) {
          const blob = await resp.blob();
          const safeName = `${m.senderName}_${m.file.originalName}`;
          zip.file(safeName, blob);
        }
      }
      const content = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(content);
      const a = document.createElement('a');
      a.href = url;
      a.download = `TezDrop_${code}.zip`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showToast('Barcha fayllar ZIP qilib yuklandi');
    } catch {
      showToast('ZIP yaratishda xatolik yuz berdi');
    } finally {
      setZipping(false);
    }
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    const res = await fetch(`/api/rooms/${code}/settings`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'x-owner-token': ownerToken
      },
      body: JSON.stringify({
        name: editName,
        retentionHours: Number(editRetention),
        privacyMode: editPrivacy,
        isLocked: editLocked,
        pin: editPin
      })
    });
    if (res.ok) {
      setShowSettingsModal(false);
      fetchRoom();
      showToast('Sozlamalar saqlandi');
    }
  };

  const executeConfirmedAction = async () => {
    if (confirmAction === 'clear') {
      const res = await fetch(`/api/rooms/${code}/messages`, {
        method: 'DELETE',
        headers: { 'x-owner-token': ownerToken }
      });
      if (res.ok) {
        setConfirmAction(null);
        setShowSettingsModal(false);
        showToast('Chat tozalandi');
      }
    } else if (confirmAction === 'delete') {
      const res = await fetch(`/api/rooms/${code}`, {
        method: 'DELETE',
        headers: { 'x-owner-token': ownerToken }
      });
      if (res.ok) {
        const recent = JSON.parse(localStorage.getItem('tezdrop_recent_rooms') || '[]').filter(r => r.code !== code);
        localStorage.setItem('tezdrop_recent_rooms', JSON.stringify(recent));
        localStorage.removeItem(`tezdrop_owner_${code.toUpperCase()}`);
        setConfirmAction(null);
        onBack();
      }
    }
  };

  const roomUrl = `${networkBaseUrl}/?room=${code}`;
  const fileCount = messages.filter(m => m.file && m.file.url).length;

  if (loading) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center text-slate-500 font-medium">
        Xona yuklanmoqda...
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-4 text-center">
        <div className="bg-white border border-slate-200 rounded-3xl p-8 max-w-md w-full shadow-sm">
          <p className="text-slate-900 font-semibold text-lg mb-2">{error}</p>
          <p className="text-slate-500 text-sm mb-6">Xona kodini tekshirib qayta urinib ko‘ring.</p>
          <button
            onClick={onBack}
            className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold cursor-pointer"
          >
            Bosh sahifaga qaytish
          </button>
        </div>
      </div>
    );
  }

  if (requiresPin) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="bg-white border border-slate-200 rounded-3xl p-8 max-w-sm w-full text-center shadow-sm">
          <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto mb-4">
            <Lock className="w-6 h-6" />
          </div>
          <h2 className="text-xl font-bold text-slate-900 mb-1">Xona himoyalangan</h2>
          <p className="text-sm text-slate-500 mb-6">Kirish uchun PIN-kodni kiriting</p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setActivePin(pinInput);
              fetchRoom(pinInput);
            }}
            className="space-y-3"
          >
            <input
              type="password"
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              placeholder="PIN-kod"
              autoFocus
              className="w-full px-4 py-3 rounded-xl bg-slate-50 border border-slate-300 text-center text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
            />
            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold cursor-pointer"
            >
              Kirish
            </button>
            <button
              type="button"
              onClick={onBack}
              className="w-full py-2 text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
            >
              Orqaga qaytish
            </button>
          </form>
        </div>
      </div>
    );
  }

  const retentionLabel =
    room.settings.retentionHours === 0
      ? 'Doimiy'
      : room.settings.retentionHours === 1
      ? '1 soat'
      : room.settings.retentionHours === 24
      ? '24 soat'
      : `${room.settings.retentionHours / 24} kun`;

  return (
    <div
      className="h-dvh bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col relative overflow-hidden transition-colors duration-200"
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragging(false);
        if (e.dataTransfer.files?.length > 0) {
          uploadFiles(e.dataTransfer.files);
        }
      }}
    >
      {/* In-app Toast Notification */}
      {toast && (
        <div className="fixed top-20 right-4 sm:right-6 z-50 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold shadow-lg flex items-center gap-2 no-print">
          <CheckCircle2 className="w-4 h-4 text-blue-400 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* Drag & Drop Overlay */}
      {isDragging && (
        <div className="absolute inset-0 z-50 bg-blue-600/90 backdrop-blur-sm border-4 border-dashed border-white flex flex-col items-center justify-center pointer-events-none">
          <UploadCloud className="w-16 h-16 text-white mb-3 animate-bounce" />
          <p className="text-2xl font-bold text-white">Fayllarni shu yerga tashlang</p>
          <p className="text-sm text-blue-100 mt-1">Darhol xonaga yuklanadi</p>
        </div>
      )}

      {/* Top Navigation / Header (Full Width, Mobile-First) */}
      <header className="border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 px-2.5 sm:px-6 min-h-14 sm:h-16 py-2 flex items-center justify-between gap-2 z-20 no-print">
        <div className="flex items-center gap-1.5 sm:gap-3 min-w-0 flex-1">
          <button
            onClick={onBack}
            aria-label="Bosh sahifaga qaytish"
            className="p-1.5 sm:p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition shrink-0 cursor-pointer"
            title="Bosh sahifaga qaytish"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 sm:gap-2">
              <h1 className="font-bold text-slate-900 dark:text-white truncate text-sm sm:text-lg">{room.name}</h1>
              {room.isOwner && (
                <>
                  <span className="font-mono text-[11px] sm:text-xs font-bold px-2 py-0.5 rounded-lg bg-blue-50 dark:bg-blue-950 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 shrink-0">
                    {room.code}
                  </span>
                  <span className="hidden md:inline-block text-xs font-semibold px-2.5 py-0.5 rounded-full bg-blue-600 text-white shrink-0">
                    Xona egasi
                  </span>
                </>
              )}
            </div>
            <div className="flex items-center gap-2.5 sm:gap-4 text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 mt-0.5 whitespace-nowrap overflow-hidden">
              {room.isOwner && (
                <span className="flex items-center gap-1 text-blue-600 dark:text-blue-400 font-medium shrink-0">
                  <Users className="w-3.5 h-3.5" /> {onlineCount} onlayn
                </span>
              )}
              <span className="flex items-center gap-1 shrink-0">
                <Shield className="w-3.5 h-3.5" />
                {room.settings.privacyMode === 'dropbox' ? 'Drop-box' : 'Ochiq chat'}
              </span>
              <span className="hidden sm:flex items-center gap-1 shrink-0">
                <Clock className="w-3.5 h-3.5" /> Tozalash: {retentionLabel}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          {fileCount >= 2 && (
            <button
              onClick={handleDownloadAllZip}
              disabled={zipping}
              className="flex items-center gap-1.5 p-2 sm:px-3 sm:py-2 rounded-xl bg-slate-100 dark:bg-slate-900 hover:bg-blue-50 text-slate-700 dark:text-slate-200 hover:text-blue-600 border border-slate-200 dark:border-slate-800 text-xs font-semibold transition cursor-pointer disabled:opacity-50 whitespace-nowrap"
              title="Barcha fayllarni ZIP arxiv qilib yuklash"
            >
              <Archive className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">{zipping ? 'Yig‘ilmoqda...' : 'ZIP yuklash'}</span>
            </button>
          )}

          <button
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Kunduzgi rejim' : 'Tungi rejim'}
            className="p-2 sm:p-2.5 rounded-xl bg-slate-100 dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 transition cursor-pointer shrink-0"
            title={theme === 'dark' ? 'Kunduzgi rejim' : 'Tungi rejim'}
          >
            {theme === 'dark' ? <Sun className="w-4 h-4 text-blue-400" /> : <Moon className="w-4 h-4 text-blue-600" />}
          </button>

          <button
            onClick={() => setSoundEnabled(!soundEnabled)}
            aria-label={soundEnabled ? 'Ovozni o‘chirish' : 'Ovozni yoqish'}
            className="p-2 sm:p-2.5 rounded-xl bg-slate-100 dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 transition cursor-pointer shrink-0"
            title={soundEnabled ? 'Ovozni o‘chirish' : 'Ovozni yoqish'}
          >
            {soundEnabled ? <Volume2 className="w-4 h-4 text-blue-600 dark:text-blue-400" /> : <VolumeX className="w-4 h-4 text-slate-400" />}
          </button>

          {room.isOwner && (
            <>
              <button
                onClick={() => setShowQrModal(true)}
                aria-label="QR-kod"
                className="lg:hidden flex items-center gap-1.5 p-2 sm:px-3 sm:py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition cursor-pointer shrink-0 whitespace-nowrap"
              >
                <QrCode className="w-4 h-4 shrink-0" />
                <span className="hidden sm:inline">QR-kod</span>
              </button>

              <button
                onClick={() => setShowSettingsModal(true)}
                aria-label="Sozlamalar"
                className="flex items-center gap-1.5 p-2 sm:px-3.5 sm:py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition cursor-pointer shrink-0 whitespace-nowrap"
              >
                <Settings className="w-4 h-4 shrink-0" />
                <span className="hidden sm:inline">Sozlamalar</span>
              </button>
            </>
          )}
        </div>
      </header>

      {/* Main Wide 2-Column Workspace */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left/Center: Chat Feed + Composer */}
        <div className="flex-1 flex flex-col min-w-0 bg-slate-50 dark:bg-slate-950">
          {room.settings.privacyMode === 'dropbox' && (
            <div className="bg-blue-50 border-b border-blue-200 px-4 py-2 text-xs text-blue-800 text-center flex items-center justify-center gap-2 no-print">
              <Shield className="w-4 h-4 text-blue-600 shrink-0" />
              {room.isOwner
                ? 'Drop-box rejimi yoqilgan: Siz barcha mijozlarning fayllarini ko‘rasiz, mijozlar esa faqat o‘z yuborganini ko‘radi.'
                : 'Maxfiylik rejimi: Siz faqat o‘zingiz yuborgan fayllarni ko‘rasiz. Xona egasi hammasini qabul qiladi.'}
            </div>
          )}

          {/* Messages List */}
          <main className="flex-1 overflow-y-auto px-4 sm:px-8 py-6 space-y-4">
            {messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center py-12 text-slate-400">
                <div className="w-16 h-16 rounded-2xl bg-white border border-slate-200 flex items-center justify-center mb-4 shadow-sm">
                  <UploadCloud className="w-8 h-8 text-blue-600" />
                </div>
                <p className="text-base font-semibold text-slate-800 mb-1">Xona bo‘sh</p>
                <p className="text-sm text-slate-500 max-w-md">
                  Faylni shu yerga sudrab tashlang, <kbd className="px-1.5 py-0.5 bg-white border border-slate-300 rounded text-slate-700 text-xs">Ctrl+V</kbd> bilan rasm qo‘ying yoki pastdan matn yuboring.
                </p>
              </div>
            ) : (
              messages.map((msg) => {
                const isMine = msg.senderId === clientId;
                return (
                  <div key={msg.id} className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}>
                    <div
                      className={`max-w-[92%] sm:max-w-[75%] rounded-2xl p-4 border shadow-xs ${
                        isMine
                          ? 'bg-blue-600 text-white border-blue-600'
                          : 'bg-white text-slate-900 border-slate-200'
                      }`}
                    >
                      {/* Header */}
                      <div className="flex items-center justify-between gap-4 mb-2 text-xs">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className={`font-bold ${isMine ? 'text-white' : 'text-blue-600'}`}>
                            {msg.senderName}
                          </span>
                          {msg.isOwnerMessage && (
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                                isMine ? 'bg-white/20 text-white' : 'bg-blue-50 text-blue-700'
                              }`}
                            >
                              Egasi
                            </span>
                          )}
                          {msg.burnAfterRead && (
                            <span
                              className={`flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                                isMine ? 'bg-white/20 text-white' : 'bg-blue-50 text-blue-700'
                              }`}
                            >
                              <Flame className="w-3 h-3" /> 1-martalik
                            </span>
                          )}
                          {msg.printed && (
                            <span
                              className={`flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                                isMine ? 'bg-white text-blue-600' : 'bg-blue-600 text-white'
                              }`}
                            >
                              <CheckCircle2 className="w-3 h-3" /> Chop etildi
                            </span>
                          )}
                        </div>
                        <div className={`flex items-center gap-2 ${isMine ? 'text-blue-100' : 'text-slate-400'}`}>
                          <span>{formatRemaining(msg.expiresAt)}</span>
                          <span>•</span>
                          <span>{formatTime(msg.createdAt)}</span>
                          {(room.isOwner || isMine) && (
                            <button
                              onClick={() => deleteMessage(msg.id)}
                              aria-label="Xabarni o‘chirish"
                              className={`transition cursor-pointer ${
                                isMine ? 'text-blue-100 hover:text-white' : 'text-slate-400 hover:text-slate-700'
                              }`}
                              title="O‘chirish"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Image */}
                      {msg.type === 'image' && msg.file && (
                        <div className="space-y-2">
                          <div
                            className="relative group rounded-xl overflow-hidden bg-slate-100 border border-slate-200 cursor-pointer max-w-md"
                            onClick={() => setPreviewImage(msg)}
                          >
                            <img src={msg.file.url} alt={msg.file.originalName} className="max-h-72 w-full object-contain" />
                            <div className="absolute inset-0 bg-slate-900/30 opacity-0 group-hover:opacity-100 transition flex items-center justify-center">
                              <Eye className="w-6 h-6 text-white" />
                            </div>
                          </div>
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                            <span className={`truncate flex items-center gap-1 ${isMine ? 'text-blue-100' : 'text-slate-500'}`}>
                              <ImageIcon className="w-3.5 h-3.5 shrink-0" />
                              {msg.file.originalName} ({formatBytes(msg.file.size)})
                            </span>
                            <div className="flex items-center gap-1.5">
                              {room.isOwner && (
                                <button
                                  onClick={() => togglePrinted(msg.id)}
                                  className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg font-semibold transition cursor-pointer ${
                                    msg.printed
                                      ? isMine
                                        ? 'bg-white text-blue-600'
                                        : 'bg-blue-50 text-blue-700 border border-blue-200'
                                      : isMine
                                      ? 'bg-blue-700 text-white hover:bg-blue-800'
                                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                                  }`}
                                >
                                  <Printer className="w-3.5 h-3.5" /> {msg.printed ? 'Chop etildi ✓' : 'Chop etish'}
                                </button>
                              )}
                              <a
                                href={msg.file.url}
                                download={msg.file.originalName}
                                onClick={() => {
                                  if (msg.burnAfterRead) setTimeout(() => burnMessage(msg.id), 1000);
                                }}
                                className={`flex items-center gap-1 px-3 py-1.5 rounded-lg font-semibold transition shrink-0 ${
                                  isMine
                                    ? 'bg-white text-blue-600 hover:bg-blue-50'
                                    : 'bg-blue-600 text-white hover:bg-blue-700'
                                }`}
                              >
                                <Download className="w-3.5 h-3.5" /> Yuklash
                              </a>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* File */}
                      {msg.type === 'file' && msg.file && (
                        <div className="space-y-2">
                          <div
                            className={`flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 p-3 rounded-xl border ${
                              isMine ? 'bg-blue-700/50 border-blue-500' : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700'
                            }`}
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div
                                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                                  isMine ? 'bg-white/15 text-white' : 'bg-blue-50 text-blue-600'
                                }`}
                              >
                                <FileText className="w-5 h-5" />
                              </div>
                              <div className="min-w-0">
                                <div className="text-sm font-semibold truncate">{msg.file.originalName}</div>
                                <div className={`text-xs ${isMine ? 'text-blue-100' : 'text-slate-500'}`}>
                                  {formatBytes(msg.file.size)}
                                </div>
                              </div>
                            </div>
                            <a
                              href={msg.file.url}
                              download={msg.file.originalName}
                              onClick={() => {
                                if (msg.burnAfterRead) setTimeout(() => burnMessage(msg.id), 1000);
                              }}
                              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition shrink-0 ${
                                isMine
                                  ? 'bg-white text-blue-600 hover:bg-blue-50'
                                  : 'bg-blue-600 text-white hover:bg-blue-700'
                              }`}
                            >
                              <Download className="w-3.5 h-3.5" /> Yuklash
                            </a>
                          </div>
                          {room.isOwner && (
                            <div className="flex justify-end">
                              <button
                                onClick={() => togglePrinted(msg.id)}
                                className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                                  msg.printed
                                    ? isMine
                                      ? 'bg-white text-blue-600'
                                      : 'bg-blue-50 text-blue-700 border border-blue-200'
                                    : isMine
                                    ? 'bg-blue-700 text-white hover:bg-blue-800'
                                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                                }`}
                              >
                                <Printer className="w-3.5 h-3.5" /> {msg.printed ? 'Chop etildi ✓' : 'Chop etildi deb belgilash'}
                              </button>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Code */}
                      {msg.type === 'code' && (
                        <div className="mt-1">
                          <pre className="p-3.5 rounded-xl bg-slate-900 text-white text-xs font-mono overflow-x-auto max-h-72">
                            <code>{msg.text}</code>
                          </pre>
                          <button
                            onClick={() => handleCopy(msg.id, msg.text, msg.burnAfterRead)}
                            className={`mt-2 flex items-center gap-1 text-xs font-medium cursor-pointer ${
                              isMine ? 'text-blue-100 hover:text-white' : 'text-blue-600 hover:text-blue-700'
                            }`}
                          >
                            {copiedId === msg.id ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                            {copiedId === msg.id ? 'Nusxalandi!' : 'Kodni nusxalash'}
                          </button>
                        </div>
                      )}

                      {/* Text / Caption */}
                      {msg.type !== 'code' && msg.text && (
                        <div className="mt-1 flex items-start justify-between gap-3">
                          <p className="text-sm whitespace-pre-wrap break-words leading-relaxed">{msg.text}</p>
                          {msg.type === 'text' && (
                            <button
                              onClick={() => handleCopy(msg.id, msg.text, msg.burnAfterRead)}
                              aria-label="Matnni nusxalash"
                              className={`p-1.5 rounded-lg shrink-0 transition cursor-pointer ${
                                isMine ? 'hover:bg-blue-500 text-blue-100' : 'hover:bg-slate-100 text-slate-400 hover:text-blue-600'
                              }`}
                              title="Nusxalash"
                            >
                              {copiedId === msg.id ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}
            <div ref={chatEndRef} />
          </main>

          {/* Bottom Composer */}
          <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 sm:px-8 py-3 sm:py-4 z-20 no-print">
            <div className="space-y-2.5">
              {/* Upload Progress Bar */}
              {uploading && (
                <div className="space-y-1">
                  <div className="flex justify-between text-xs font-semibold text-blue-600">
                    <span>Fayl yuklanmoqda...</span>
                    <span>{uploadProgress}%</span>
                  </div>
                  <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-blue-600 transition-all duration-150"
                      style={{ width: `${uploadProgress}%` }}
                    />
                  </div>
                </div>
              )}

              {room.settings.isLocked && !room.isOwner ? (
                <div className="p-3 rounded-xl bg-slate-100 border border-slate-200 text-slate-700 text-sm text-center font-medium">
                  Xona egasi tomonidan vaqtincha yopilgan. Yangi fayl yuborib bo‘lmaydi.
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-1.5 sm:gap-2">
                      <span className="text-slate-500 dark:text-slate-400 font-medium">Ism:</span>
                      <input
                        type="text"
                        value={senderName}
                        onChange={(e) => handleNameChange(e.target.value)}
                        placeholder="Ali"
                        className="px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 focus:border-blue-600 focus:bg-white dark:focus:bg-slate-950 focus:outline-none text-slate-900 dark:text-white w-28 sm:w-44"
                      />
                    </div>

                    <div className="flex items-center gap-1.5 sm:gap-2">
                      <button
                        type="button"
                        onClick={() => setIsCodeMode(!isCodeMode)}
                        className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg border font-medium whitespace-nowrap transition cursor-pointer ${
                          isCodeMode
                            ? 'bg-blue-600 border-blue-600 text-white'
                            : 'bg-white dark:bg-slate-950 border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-blue-600 hover:text-blue-600'
                        }`}
                      >
                        <Code2 className="w-3.5 h-3.5" /> Kod
                      </button>

                      <button
                        type="button"
                        onClick={() => setBurnAfterRead(!burnAfterRead)}
                        className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg border font-medium whitespace-nowrap transition cursor-pointer ${
                          burnAfterRead
                            ? 'bg-blue-600 border-blue-600 text-white'
                            : 'bg-white dark:bg-slate-950 border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-blue-600 hover:text-blue-600'
                        }`}
                        title="O‘qilgandan yoki yuklangandan keyin avtomatik o‘chadi"
                      >
                        <Flame className="w-3.5 h-3.5" /> 1-martalik
                      </button>
                    </div>
                  </div>

                  <form onSubmit={handleSendText} className="flex items-end gap-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      multiple
                      className="hidden"
                      onChange={(e) => uploadFiles(e.target.files)}
                    />
                    <button
                      type="button"
                      disabled={uploading}
                      aria-label="Fayl yoki rasm tanlash"
                      onClick={() => fileInputRef.current?.click()}
                      className="p-3 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-blue-50 text-slate-700 dark:text-slate-200 hover:text-blue-600 border border-slate-200 dark:border-slate-700 transition shrink-0 cursor-pointer disabled:opacity-50"
                      title="Fayl yoki rasm tanlash"
                    >
                      <Paperclip className="w-5 h-5" />
                    </button>

                    <textarea
                      rows={1}
                      value={text}
                      onChange={(e) => setText(e.target.value)}
                      onPaste={handlePaste}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                          e.preventDefault();
                          handleSendText();
                        }
                      }}
                      placeholder={
                        uploading
                          ? `Yuklanmoqda (${uploadProgress}%)...`
                          : isCodeMode
                          ? 'Kodni shu yerga tashlang...'
                          : 'Matn, link yoki rasm tashlang...'
                      }
                      className={`flex-1 min-h-[44px] px-3.5 py-2.5 leading-snug rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 focus:border-blue-600 focus:bg-white dark:focus:bg-slate-950 focus:outline-none text-sm text-slate-900 dark:text-white placeholder-slate-400 resize-none max-h-32 ${
                        isCodeMode ? 'font-mono' : ''
                      }`}
                    />

                    <button
                      type="submit"
                      aria-label="Yuborish"
                      disabled={!text.trim() || uploading}
                      className="p-3 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-slate-200 dark:disabled:bg-slate-800 disabled:text-slate-400 text-white transition shrink-0 cursor-pointer"
                    >
                      <Send className="w-5 h-5" />
                    </button>
                  </form>
                </>
              )}
            </div>
          </footer>
        </div>

        {/* Right Desktop Sidebar: Permanent QR & Room Info (OWNER ONLY) */}
        {room.isOwner && (
          <aside className="hidden lg:flex w-80 border-l border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex-col p-6 justify-between overflow-y-auto">
            <div className="space-y-6 text-center">
              <div>
                <h2 className="font-bold text-slate-900 dark:text-white text-lg">Tezkor Ulanish</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Telefondan skaner qilib fayl tashlang</p>
              </div>

              <div className="p-4 rounded-2xl bg-white border-2 border-slate-200 dark:border-slate-700 inline-block">
                <QRCodeSVG value={roomUrl} size={180} />
              </div>

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-mono text-slate-700 dark:text-slate-300 break-all">
                {roomUrl}
              </div>

              <div className="flex flex-col gap-2">
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(roomUrl);
                    setCopiedUrl(true);
                    showToast('Havola nusxalandi');
                    setTimeout(() => setCopiedUrl(false), 2000);
                  }}
                  className="w-full py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer no-print"
                >
                  {copiedUrl ? <Check className="w-4 h-4 text-blue-600 dark:text-blue-400" /> : <Copy className="w-4 h-4" />}
                  {copiedUrl ? 'Havola nusxalandi!' : 'Havolani nusxalash'}
                </button>
                <button
                  onClick={() => window.print()}
                  className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer no-print"
                >
                  <Printer className="w-4 h-4" /> QR-kodni chop etish
                </button>
              </div>
            </div>

            <div className="pt-6 border-t border-slate-200 dark:border-slate-800 space-y-2 text-xs text-slate-500 dark:text-slate-400 no-print">
              <div className="flex justify-between">
                <span>Xona kodi:</span>
                <span className="font-mono font-bold text-slate-900 dark:text-white">{room.code}</span>
              </div>
              <div className="flex justify-between">
                <span>Rejim:</span>
                <span className="font-semibold text-slate-900 dark:text-white">
                  {room.settings.privacyMode === 'dropbox' ? 'Drop-box' : 'Ochiq chat'}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Avto-tozalash:</span>
                <span className="font-semibold text-slate-900 dark:text-white">{retentionLabel}</span>
              </div>
            </div>
          </aside>
        )}
      </div>

      {/* Mobile QR Code Modal (OWNER ONLY) */}
      {showQrModal && room.isOwner && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-6 max-w-sm w-full text-center relative shadow-xl max-h-[90dvh] overflow-y-auto">
            <button
              onClick={() => setShowQrModal(false)}
              aria-label="Yopish"
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-800 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            <h3 className="text-lg font-bold text-slate-900 mb-1">{room.name}</h3>
            <p className="text-xs text-slate-500 mb-4">Telefondan skaner qilib fayl tashlang</p>

            <div className="bg-white p-4 rounded-2xl border border-slate-200 inline-block mb-4">
              <QRCodeSVG value={roomUrl} size={200} />
            </div>

            <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-mono text-slate-700 break-all mb-4">
              {roomUrl}
            </div>

            <div className="flex gap-2">
              <button
                onClick={() => {
                  navigator.clipboard.writeText(roomUrl);
                  showToast('Havola nusxalandi');
                }}
                className="flex-1 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" /> Havolani nusxalash
              </button>
              <button
                onClick={() => window.print()}
                className="flex-1 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" /> QR-kodni chop etish
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Owner Settings Modal */}
      {showSettingsModal && room.isOwner && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-3xl p-6 max-w-md w-full relative shadow-xl max-h-[90vh] overflow-y-auto">
            <button
              onClick={() => setShowSettingsModal(false)}
              aria-label="Yopish"
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-800 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            <h3 className="text-xl font-bold text-slate-900 mb-5">Xona Sozlamalari</h3>

            <form onSubmit={handleSaveSettings} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Xona nomi</label>
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Avtomatik tozalash muddati</label>
                <select
                  value={editRetention}
                  onChange={(e) => setEditRetention(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                >
                  <option value={1}>1 soatdan keyin</option>
                  <option value={24}>1 kundan keyin (24 soat)</option>
                  <option value={168}>7 kundan keyin</option>
                  <option value={0}>Hech qachon (Doimiy)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Maxfiylik rejimi</label>
                <select
                  value={editPrivacy}
                  onChange={(e) => setEditPrivacy(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                >
                  <option value="public">Ochiq Chat (Hamma ko‘radi)</option>
                  <option value="dropbox">Drop-box / Printer (Faqat egasi ko‘radi)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Yangi PIN-kod (bo‘sh = o‘chirish)</label>
                <input
                  type="text"
                  value={editPin}
                  onChange={(e) => setEditPin(e.target.value)}
                  placeholder="Masalan: 1234"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>

              <label className="flex items-center justify-between p-3.5 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
                <span className="flex items-center gap-2 text-sm font-medium text-slate-800">
                  {editLocked ? <Lock className="w-4 h-4 text-blue-600" /> : <Unlock className="w-4 h-4 text-blue-600" />}
                  Xonani vaqtincha yopish
                </span>
                <input
                  type="checkbox"
                  checked={editLocked}
                  onChange={(e) => setEditLocked(e.target.checked)}
                  className="w-4 h-4 accent-blue-600"
                />
              </label>

              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold cursor-pointer"
              >
                Sozlamalarni saqlash
              </button>
            </form>

            {/* Separated Danger Zone */}
            <div className="mt-6 pt-5 border-t border-slate-200 space-y-2.5">
              <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Xavfli amallar</div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmAction('clear')}
                  className="flex-1 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold cursor-pointer"
                >
                  Chatni tozalash
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmAction('delete')}
                  className="flex-1 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
                >
                  Xonani o‘chirish
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Custom Confirmation Modal */}
      {confirmAction && (
        <div className="fixed inset-0 z-[60] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-3xl p-6 max-w-sm w-full shadow-xl">
            <h3 className="text-lg font-bold text-slate-900 mb-2">
              {confirmAction === 'clear' ? 'Chatni tozalash' : 'Xonani butunlay o‘chirish'}
            </h3>
            <p className="text-sm text-slate-600 mb-6">
              {confirmAction === 'clear'
                ? 'Xonadagi barcha xabarlar va fayllar butunlay o‘chiriladi. Davom etasizmi?'
                : 'Xona va undagi barcha fayllar serverdan butunlay o‘chiriladi. Boshqa hech kim kira olmaydi.'}
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => setConfirmAction(null)}
                className="flex-1 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-semibold cursor-pointer"
              >
                Bekor qilish
              </button>
              <button
                onClick={executeConfirmedAction}
                className="flex-1 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold cursor-pointer"
              >
                Tasdiqlash
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Captcha Verification Modal for Guests */}
      {captchaModal && (
        <div className="fixed inset-0 z-[65] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 max-w-sm w-full shadow-xl relative">
            <button
              onClick={() => setCaptchaModal(null)}
              aria-label="Yopish"
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-800 dark:hover:text-white cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-1 flex items-center gap-2">
              <Shield className="w-5 h-5 text-blue-600" /> Botlardan himoya
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
              Fayl yoki xabar yuborish uchun odam ekanligingizni tasdiqlang (1 soat amal qiladi).
            </p>
            {captchaError && (
              <div className="mb-3 p-2.5 rounded-xl bg-blue-50 dark:bg-blue-950 text-blue-700 dark:text-blue-300 text-xs font-medium">
                {captchaError}
              </div>
            )}
            <form onSubmit={handleVerifyCaptcha} className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div
                  className="rounded-xl overflow-hidden border border-blue-200 dark:border-blue-800"
                  dangerouslySetInnerHTML={{ __html: captchaModal.svg }}
                />
                <button
                  type="button"
                  onClick={openCaptchaModal}
                  className="p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-blue-600 cursor-pointer"
                  title="Yangilash"
                >
                  <RefreshCw className="w-4 h-4" />
                </button>
              </div>
              <input
                type="text"
                required
                autoFocus
                value={captchaAnswer}
                onChange={(e) => setCaptchaAnswer(e.target.value)}
                placeholder="Javobni kiriting..."
                className="w-full px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:border-blue-600 focus:outline-none"
              />
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold cursor-pointer"
              >
                Tasdiqlash
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Image Preview Lightbox */}
      {previewImage && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/90 flex flex-col items-center justify-center p-4"
          onClick={() => setPreviewImage(null)}
        >
          <button
            onClick={() => setPreviewImage(null)}
            aria-label="Rasmni yopish"
            className="absolute top-4 right-4 p-2 rounded-full bg-white text-slate-900 cursor-pointer"
          >
            <X className="w-6 h-6" />
          </button>
          <img
            src={previewImage.file.url}
            alt={previewImage.file.originalName}
            className="max-h-[85vh] max-w-full object-contain rounded-lg"
            onClick={(e) => e.stopPropagation()}
          />
          <div className="mt-4 flex items-center gap-4">
            <span className="text-sm text-white">{previewImage.file.originalName}</span>
            <a
              href={previewImage.file.url}
              download={previewImage.file.originalName}
              onClick={(e) => {
                e.stopPropagation();
                if (previewImage.burnAfterRead) {
                  setTimeout(() => {
                    burnMessage(previewImage.id);
                    setPreviewImage(null);
                  }, 1000);
                }
              }}
              className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold flex items-center gap-1.5"
            >
              <Download className="w-4 h-4" /> Yuklab olish
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
