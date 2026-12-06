import React, { useState, useEffect } from 'react';
import {
  Zap, Printer, Users, Cloud, ArrowRight, Lock, Clock,
  ShieldCheck, QrCode, History, PlusCircle, LogIn, BookOpen,
  Trash2, CheckCircle2, Sun, Moon, Send, Instagram, Github, Youtube, RefreshCw
} from 'lucide-react';
import { getRecentRooms, getOwnerToken, setOwnerToken, saveRecentRoom, getHumanToken, setHumanToken } from '../utils';

export default function HomePage({ onEnterRoom, theme, onToggleTheme }) {
  const [activeTab, setActiveTab] = useState('join'); // 'join' | 'create' | 'rooms' | 'guide'
  const [roomName, setRoomName] = useState('');
  const [retentionHours, setRetentionHours] = useState(24);
  const [privacyMode, setPrivacyMode] = useState('public');
  const [pin, setPin] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [recentRooms, setRecentRooms] = useState([]);
  const [confirmRoom, setConfirmRoom] = useState(null);
  const [captcha, setCaptcha] = useState(null);
  const [captchaAnswer, setCaptchaAnswer] = useState('');
  const [honeypot, setHoneypot] = useState('');

  const loadCaptcha = async () => {
    try {
      const r = await fetch('/api/captcha');
      const d = await r.json();
      setCaptcha(d);
      setCaptchaAnswer('');
    } catch {}
  };

  useEffect(() => {
    setRecentRooms(getRecentRooms());
    if (activeTab === 'create') {
      loadCaptcha();
    }
  }, [activeTab]);

  const applyPreset = (preset) => {
    if (preset === 'print') {
      setRoomName('Print Markazi #1');
      setPrivacyMode('dropbox');
      setRetentionHours(24);
    } else if (preset === 'class') {
      setRoomName('Darsxona / Jamoa');
      setPrivacyMode('public');
      setRetentionHours(1);
    } else if (preset === 'cloud') {
      setRoomName('Shaxsiy Bulut');
      setPrivacyMode('public');
      setRetentionHours(0);
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/rooms', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-human-token': getHumanToken()
        },
        body: JSON.stringify({
          name: roomName,
          retentionHours,
          privacyMode,
          pin,
          captchaId: captcha?.id,
          captchaAnswer,
          hp: honeypot
        })
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.requiresCaptcha) loadCaptcha();
        throw new Error(data.error || 'Xatolik yuz berdi');
      }

      if (data.humanToken) setHumanToken(data.humanToken);
      setOwnerToken(data.code, data.ownerToken);
      saveRecentRoom({ code: data.code, name: data.name, isOwner: true });
      onEnterRoom(data.code);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleJoin = (e) => {
    e.preventDefault();
    setError('');
    const cleaned = joinCode.trim().toUpperCase();
    if (cleaned.length < 4) {
      setError('Kamida 4 ta belgidan iborat xona kodini kiriting');
      return;
    }
    onEnterRoom(cleaned);
  };

  const removeRecentRoom = (roomItem) => {
    if (roomItem.isOwner) {
      setConfirmRoom(roomItem);
      return;
    }
    const updated = recentRooms.filter(r => r.code !== roomItem.code);
    localStorage.setItem('tezdrop_recent_rooms', JSON.stringify(updated));
    setRecentRooms(updated);
  };

  const confirmDeleteRoom = async () => {
    if (!confirmRoom) return;
    const token = getOwnerToken(confirmRoom.code);
    if (token) {
      await fetch(`/api/rooms/${confirmRoom.code}`, {
        method: 'DELETE',
        headers: { 'x-owner-token': token }
      });
    }
    localStorage.removeItem(`tezdrop_owner_${confirmRoom.code.toUpperCase()}`);
    const updated = recentRooms.filter(r => r.code !== confirmRoom.code);
    localStorage.setItem('tezdrop_recent_rooms', JSON.stringify(updated));
    setRecentRooms(updated);
    setConfirmRoom(null);
  };

  const navItems = [
    { id: 'join', label: 'Xonaga kirish', icon: LogIn },
    { id: 'create', label: 'Xona yaratish', icon: PlusCircle },
    { id: 'rooms', label: `Xonalarim (${recentRooms.length})`, icon: History },
    { id: 'guide', label: 'Qanday ishlaydi?', icon: BookOpen }
  ];

  const socialLinks = [
    {
      name: 'Telegram',
      handle: '@iskandarov_developer',
      url: 'https://t.me/iskandarov_developer',
      icon: Send
    },
    {
      name: 'Instagram',
      handle: '@iskandarov_.o12',
      url: 'https://instagram.com/iskandarov_.o12',
      icon: Instagram
    },
    {
      name: 'GitHub',
      handle: '@SHAHRIYORn1',
      url: 'https://github.com/SHAHRIYORn1',
      icon: Github
    },
    {
      name: 'YouTube',
      handle: '@shahriyor_dev',
      url: 'https://youtube.com/@shahriyor_dev',
      icon: Youtube
    }
  ];

  return (
    <div className="min-h-screen bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col transition-colors duration-200">
      {/* Full-Width Top Navigation */}
      <header className="border-b border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-slate-950/90 backdrop-blur-md sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-4">
          <button
            onClick={() => setActiveTab('join')}
            className="flex items-center gap-2.5 cursor-pointer group"
          >
            <div className="w-9 h-9 rounded-xl bg-blue-600 flex items-center justify-center shadow-sm group-hover:scale-105 transition">
              <Zap className="w-5 h-5 text-white" />
            </div>
            <span className="font-bold text-xl tracking-tight text-slate-900 dark:text-white">TezDrop</span>
          </button>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-1 bg-slate-50 dark:bg-slate-900 p-1 rounded-xl border border-slate-200 dark:border-slate-800">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    setError('');
                    setActiveTab(item.id);
                  }}
                  className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition cursor-pointer ${
                    isActive
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-white dark:hover:bg-slate-800'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Dark / Light Mode Toggle */}
          <button
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Kunduzgi rejim' : 'Tungi rejim'}
            className="flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold transition active:scale-95 cursor-pointer"
            title={theme === 'dark' ? 'Kunduzgi rejim' : 'Tungi rejim'}
          >
            {theme === 'dark' ? (
              <>
                <Sun className="w-4 h-4 text-blue-400" />
                <span className="hidden sm:inline">Kunduzgi</span>
              </>
            ) : (
              <>
                <Moon className="w-4 h-4 text-blue-600" />
                <span className="hidden sm:inline">Tungi</span>
              </>
            )}
          </button>
        </div>

        {/* Mobile Navigation Bar */}
        <div className="md:hidden border-t border-slate-200 dark:border-slate-800 px-3 py-2 grid grid-cols-2 gap-1.5 bg-slate-50 dark:bg-slate-900">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  setError('');
                  setActiveTab(item.id);
                }}
                className={`flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap cursor-pointer ${
                  isActive
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'bg-white dark:bg-slate-950 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                {item.label}
              </button>
            );
          })}
        </div>
      </header>

      {/* Main Content Area (Wide Container) */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-8 py-8 sm:py-12">
        {error && (
          <div className="mb-6 p-4 rounded-xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 text-blue-800 dark:text-blue-200 text-sm font-medium flex items-center justify-between animate-fade-in">
            <span>{error}</span>
            <button onClick={() => setError('')} className="text-blue-600 dark:text-blue-400 hover:underline text-xs cursor-pointer">
              Yopish
            </button>
          </div>
        )}

        {/* TAB 1: JOIN ROOM */}
        {activeTab === 'join' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center animate-fade-in">
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-blue-50 dark:bg-blue-950/70 border border-blue-200 dark:border-blue-800 text-xs font-semibold text-blue-700 dark:text-blue-300">
                <QrCode className="w-4 h-4" />
                Ro‘yxatdan o‘tishsiz • Real-time almashinuv
              </div>

              <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-tight">
                Fayl, matn va kodlarni <span className="text-blue-600 dark:text-blue-400">bir soniyada</span> uzating
              </h1>

              <p className="text-slate-600 dark:text-slate-400 text-base sm:text-lg max-w-2xl leading-relaxed">
                Telefondan kompyuterga, print-markazlarga yoki darsxonalarga Telegramga kirmasdan turib hujjat tashlang. Har bir xonada alohida QR-kod va jonli chat mavjud.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-blue-400 dark:hover:border-blue-600 hover:-translate-y-0.5 transition">
                  <Printer className="w-6 h-6 text-blue-600 dark:text-blue-400 mb-2" />
                  <h3 className="font-semibold text-sm text-slate-900 dark:text-white">Print Markazlari</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Mijozlar QR-kod orqali hujjat tashlaydi, bir-birinikini ko‘rmaydi.</p>
                </div>
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-blue-400 dark:hover:border-blue-600 hover:-translate-y-0.5 transition">
                  <Clock className="w-6 h-6 text-blue-600 dark:text-blue-400 mb-2" />
                  <h3 className="font-semibold text-sm text-slate-900 dark:text-white">Avto-tozalash</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">1 soat, 1 kun yoki 7 kundan keyin xona avtomatik tozalanadi.</p>
                </div>
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-blue-400 dark:hover:border-blue-600 hover:-translate-y-0.5 transition">
                  <ShieldCheck className="w-6 h-6 text-blue-600 dark:text-blue-400 mb-2" />
                  <h3 className="font-semibold text-sm text-slate-900 dark:text-white">To‘liq Maxfiylik</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">PIN-kod va 1 martalik o‘qilgach o‘chib ketuvchi xabarlar.</p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="bg-white dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-8 shadow-sm hover:shadow-md transition">
                <h2 className="text-2xl font-bold text-slate-900 dark:text-white mb-2">Xonaga Kirish</h2>
                <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">
                  6 xonali xona kodini kiriting yoki yangi xona oching.
                </p>

                <form onSubmit={handleJoin} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-2">
                      Xona kodi
                    </label>
                    <input
                      type="text"
                      maxLength={8}
                      value={joinCode}
                      onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                      placeholder="A7K9M2"
                      className="w-full px-4 py-4 rounded-2xl bg-slate-50 dark:bg-slate-950 border-2 border-slate-200 dark:border-slate-800 focus:border-blue-600 focus:bg-white dark:focus:bg-slate-950 focus:outline-none text-center text-2xl font-mono font-bold tracking-widest uppercase text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-600 transition"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full py-3.5 px-6 rounded-2xl bg-blue-600 hover:bg-blue-700 active:scale-[0.99] text-white font-semibold text-base transition flex items-center justify-center gap-2 cursor-pointer"
                  >
                    Xonaga kirish <ArrowRight className="w-5 h-5" />
                  </button>
                </form>

                <div className="mt-6 pt-6 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-sm">
                  <span className="text-slate-500 dark:text-slate-400">Yangi xona kerakmi?</span>
                  <button
                    onClick={() => setActiveTab('create')}
                    className="font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-700 flex items-center gap-1 cursor-pointer"
                  >
                    Xona yaratish <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: CREATE ROOM */}
        {activeTab === 'create' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 animate-fade-in">
            <div className="lg:col-span-5 space-y-4">
              <h2 className="text-2xl font-bold text-slate-900 dark:text-white">1. Tayyor shablonni tanlang</h2>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Vazifangizga mos shablonni bosing — barcha sozlamalar avtomatik to‘ldiriladi.
              </p>

              <div className="space-y-3 pt-2">
                <button
                  type="button"
                  onClick={() => applyPreset('print')}
                  className={`w-full p-5 rounded-2xl border-2 text-left transition cursor-pointer flex items-start gap-4 ${
                    privacyMode === 'dropbox'
                      ? 'border-blue-600 bg-blue-50/50 dark:bg-blue-950/40'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-blue-300 dark:hover:border-blue-700'
                  }`}
                >
                  <div className="w-11 h-11 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0">
                    <Printer className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="font-bold text-slate-900 dark:text-white">Print Markazi / Qabulxona</div>
                    <div className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                      Mijozlar QR-kod orqali fayl tashlaydi. <strong>Drop-box rejimi:</strong> mijozlar faqat o‘z yuborganini ko‘radi, egasi esa hammasini qabul qiladi.
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => applyPreset('class')}
                  className={`w-full p-5 rounded-2xl border-2 text-left transition cursor-pointer flex items-start gap-4 ${
                    privacyMode === 'public' && retentionHours === 1
                      ? 'border-blue-600 bg-blue-50/50 dark:bg-blue-950/40'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-blue-300 dark:hover:border-blue-700'
                  }`}
                >
                  <div className="w-11 h-11 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0">
                    <Users className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="font-bold text-slate-900 dark:text-white">Darsxona / Jamoaviy Chat</div>
                    <div className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                      Ochiq chat rejimi: ustoz va talabalar barcha tashlangan fayl, kod va linklarni birgalikda ko‘radi. 1 soatda tozalanadi.
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => applyPreset('cloud')}
                  className={`w-full p-5 rounded-2xl border-2 text-left transition cursor-pointer flex items-start gap-4 ${
                    retentionHours === 0
                      ? 'border-blue-600 bg-blue-50/50 dark:bg-blue-950/40'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-blue-300 dark:hover:border-blue-700'
                  }`}
                >
                  <div className="w-11 h-11 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0">
                    <Cloud className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="font-bold text-slate-900 dark:text-white">Doimiy Shaxsiy Bulut</div>
                    <div className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                      Xona doimiy ochiq turadi va fayllar o‘zingiz o‘chirmaguningizcha saqlanadi.
                    </div>
                  </div>
                </button>
              </div>
            </div>

            <div className="lg:col-span-7">
              <div className="bg-white dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-8">
                <h2 className="text-2xl font-bold text-slate-900 dark:text-white mb-6">2. Xona sozlamalari</h2>

                <form onSubmit={handleCreate} className="space-y-5">
                  <div>
                    <label className="block text-sm font-semibold text-slate-800 dark:text-slate-200 mb-2">Xona nomi</label>
                    <input
                      type="text"
                      value={roomName}
                      onChange={(e) => setRoomName(e.target.value)}
                      placeholder="Masalan: Print Markazi #1 yoki 204-auditoriya"
                      className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 focus:border-blue-600 focus:bg-white dark:focus:bg-slate-950 focus:outline-none text-sm text-slate-900 dark:text-white"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    <div>
                      <label className="flex items-center gap-1.5 text-sm font-semibold text-slate-800 dark:text-slate-200 mb-2">
                        <Clock className="w-4 h-4 text-blue-600 dark:text-blue-400" /> Avto-tozalash muddati
                      </label>
                      <select
                        value={retentionHours}
                        onChange={(e) => setRetentionHours(Number(e.target.value))}
                        className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 focus:border-blue-600 focus:bg-white dark:focus:bg-slate-950 focus:outline-none text-sm text-slate-900 dark:text-white"
                      >
                        <option value={1}>1 soatdan keyin</option>
                        <option value={24}>1 kundan keyin (24 soat)</option>
                        <option value={168}>7 kundan keyin</option>
                        <option value={0}>Hech qachon (Qo‘lda tozalash)</option>
                      </select>
                    </div>

                    <div>
                      <label className="flex items-center gap-1.5 text-sm font-semibold text-slate-800 dark:text-slate-200 mb-2">
                        <ShieldCheck className="w-4 h-4 text-blue-600 dark:text-blue-400" /> Maxfiylik rejimi
                      </label>
                      <select
                        value={privacyMode}
                        onChange={(e) => setPrivacyMode(e.target.value)}
                        className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 focus:border-blue-600 focus:bg-white dark:focus:bg-slate-950 focus:outline-none text-sm text-slate-900 dark:text-white"
                      >
                        <option value="public">Ochiq Chat (Hamma ko‘radi)</option>
                        <option value="dropbox">Drop-box (Faqat egasi ko‘radi)</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="flex items-center gap-1.5 text-sm font-semibold text-slate-800 dark:text-slate-200 mb-2">
                      <Lock className="w-4 h-4 text-blue-600 dark:text-blue-400" /> PIN-kod (ixtiyoriy)
                    </label>
                    <input
                      type="text"
                      maxLength={10}
                      value={pin}
                      onChange={(e) => setPin(e.target.value)}
                      placeholder="Bo‘sh qoldirsangiz hamma kodi bilan kiradi"
                      className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 focus:border-blue-600 focus:bg-white dark:focus:bg-slate-950 focus:outline-none text-sm text-slate-900 dark:text-white"
                    />
                  </div>

                  {/* Hidden Honeypot against automated bots */}
                  <input
                    type="text"
                    name="website"
                    value={honeypot}
                    onChange={(e) => setHoneypot(e.target.value)}
                    tabIndex={-1}
                    autoComplete="off"
                    className="hidden"
                    aria-hidden="true"
                  />

                  {/* Server-Verified Captcha */}
                  {captcha && (
                    <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                          <ShieldCheck className="w-4 h-4 text-blue-600 dark:text-blue-400" /> Botlardan himoya (Captcha)
                        </span>
                        <button
                          type="button"
                          onClick={loadCaptcha}
                          className="text-xs text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1 cursor-pointer"
                        >
                          <RefreshCw className="w-3.5 h-3.5" /> Yangilash
                        </button>
                      </div>
                      <div className="flex flex-wrap sm:flex-nowrap items-center gap-3">
                        <div
                          className="rounded-xl overflow-hidden border border-blue-200 dark:border-blue-800 shrink-0"
                          dangerouslySetInnerHTML={{ __html: captcha.svg }}
                        />
                        <input
                          type="text"
                          required
                          value={captchaAnswer}
                          onChange={(e) => setCaptchaAnswer(e.target.value)}
                          placeholder="Javobni yozing..."
                          className="flex-1 min-w-[140px] px-4 py-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 focus:border-blue-600 focus:outline-none text-sm font-semibold text-slate-900 dark:text-white"
                        />
                      </div>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-4 px-6 rounded-2xl bg-blue-600 hover:bg-blue-700 active:scale-[0.99] text-white font-semibold text-base flex items-center justify-center gap-2 transition disabled:opacity-50 cursor-pointer"
                  >
                    {loading ? 'Yaratilmoqda...' : 'Xonani Ochish va QR-kod Olish'}
                    <ArrowRight className="w-5 h-5" />
                  </button>
                </form>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: MY ROOMS */}
        {activeTab === 'rooms' && (
          <div className="space-y-6 animate-fade-in">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-2xl font-bold text-slate-900 dark:text-white">Xonalarim va Oxirgi Tashriflar</h2>
                <p className="text-sm text-slate-500 dark:text-slate-400">Siz yaratgan yoki kirgan xonalar ro‘yxati</p>
              </div>
              <button
                onClick={() => setActiveTab('create')}
                className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold flex items-center gap-2 self-start cursor-pointer"
              >
                <PlusCircle className="w-4 h-4" /> Yangi xona ochish
              </button>
            </div>

            {recentRooms.length === 0 ? (
              <div className="p-12 rounded-3xl border-2 border-dashed border-slate-200 dark:border-slate-800 text-center">
                <History className="w-12 h-12 text-slate-300 dark:text-slate-700 mx-auto mb-3" />
                <h3 className="text-lg font-semibold text-slate-800 dark:text-slate-200">Hozircha xonalar yo‘q</h3>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 mb-5">Yangi xona yarating yoki kod orqali kiring.</p>
                <button
                  onClick={() => setActiveTab('create')}
                  className="px-5 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-semibold cursor-pointer"
                >
                  Xona yaratish
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {recentRooms.map((r) => (
                  <div
                    key={r.code}
                    className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-blue-400 dark:hover:border-blue-600 transition flex flex-col justify-between gap-4"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-bold text-slate-900 dark:text-white text-lg">{r.name}</h3>
                        <p className="text-xs font-mono text-slate-500 dark:text-slate-400 mt-0.5">Kod: {r.code}</p>
                      </div>
                      <span
                        className={`text-xs font-semibold px-2.5 py-1 rounded-full ${
                          r.isOwner
                            ? 'bg-blue-600 text-white'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {r.isOwner ? 'Egasi' : 'Mehmon'}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                      <button
                        onClick={() => onEnterRoom(r.code)}
                        className="flex-1 py-2 px-3 rounded-xl bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-600 text-blue-700 dark:text-blue-300 hover:text-white text-sm font-semibold transition cursor-pointer"
                      >
                        Xonaga kirish
                      </button>
                      <button
                        onClick={() => removeRecentRoom(r)}
                        className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                        title={r.isOwner ? 'Xonani butunlay o‘chirish' : 'Ro‘yxatdan o‘chirish'}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 4: GUIDE */}
        {activeTab === 'guide' && (
          <div className="space-y-8 animate-fade-in">
            <div>
              <h2 className="text-3xl font-bold text-slate-900 dark:text-white">TezDrop qanday ishlaydi?</h2>
              <p className="text-slate-500 dark:text-slate-400 mt-1">Har xil vaziyatlar uchun qulay va xavfsiz yechimlar</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="p-6 rounded-3xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 space-y-3">
                <div className="w-10 h-10 rounded-xl bg-blue-600 text-white font-bold flex items-center justify-center">1</div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">Xona oching</h3>
                <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  Print markazi yoki darsxona uchun xona oching. Avtomatik tozalash vaqtini (masalan, 24 soat) va maxfiylik rejimini belgilang.
                </p>
              </div>

              <div className="p-6 rounded-3xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 space-y-3">
                <div className="w-10 h-10 rounded-xl bg-blue-600 text-white font-bold flex items-center justify-center">2</div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">QR-kodni ulashing</h3>
                <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  Xona ichidagi QR-kodni ekranda ko‘rsating yoki chop etib stolga qo‘ying. Mijozlar hech qanday ilovasiz skaner qilib kiradi.
                </p>
              </div>

              <div className="p-6 rounded-3xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 space-y-3">
                <div className="w-10 h-10 rounded-xl bg-blue-600 text-white font-bold flex items-center justify-center">3</div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">Jonli qabul qiling</h3>
                <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  Mijozlar ismini yozib fayl, rasm yoki matn yuboradi — sizning ekraningizda darhol chat ko‘rinishida ovozli signal bilan chiqadi.
                </p>
              </div>
            </div>

            <div className="p-6 sm:p-8 rounded-3xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900">
              <h3 className="text-xl font-bold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
                <CheckCircle2 className="w-6 h-6 text-blue-600 dark:text-blue-400" /> Drop-box (Faqat egasi ko‘rsin) rejimi nima?
              </h3>
              <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed max-w-4xl">
                Agar siz Print markazi ochgan bo‘lsangiz, mijozlar pasport yoki shaxsiy hujjatlarini yuborishadi. <strong>Drop-box</strong> rejimini yoqsangiz, har bir mijoz faqat o‘zi yuborgan fayllarni ko‘radi — boshqa mijozlarning hujjatlarini ko‘ra olmaydi. Siz esa xona egasi sifatida hamma mijozlarning fayllarini bitta chatda ko‘rib, chop etib berasiz.
              </p>
            </div>
          </div>
        )}
      </main>

      {/* Footer with Developer Social Links */}
      <footer className="border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 py-8">
          <div className="flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center">
                <Zap className="w-4 h-4 text-white" />
              </div>
              <div>
                <div className="font-bold text-sm text-slate-900 dark:text-white">TezDrop</div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  © {new Date().getFullYear()} • Shahriyor Iskandarov tomonidan yaratilgan
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2.5">
              {socialLinks.map((s) => {
                const Icon = s.icon;
                return (
                  <a
                    key={s.name}
                    href={s.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-blue-600 dark:hover:border-blue-500 text-slate-700 dark:text-slate-200 hover:text-blue-600 dark:hover:text-blue-400 text-xs font-semibold transition hover:-translate-y-0.5"
                  >
                    <Icon className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                    <span>{s.handle}</span>
                  </a>
                );
              })}
            </div>
          </div>
        </div>
      </footer>

      {/* Custom Confirm Delete Modal */}
      {confirmRoom && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 max-w-sm w-full shadow-xl">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-2">Xonani o‘chirish</h3>
            <p className="text-sm text-slate-600 dark:text-slate-400 mb-6">
              <strong>"{confirmRoom.name}"</strong> xonasi va undagi barcha fayllar serverdan butunlay o‘chiriladi. Boshqa hech kim bu kod bilan kira olmaydi.
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => setConfirmRoom(null)}
                className="flex-1 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-sm font-semibold cursor-pointer"
              >
                Bekor qilish
              </button>
              <button
                onClick={confirmDeleteRoom}
                className="flex-1 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold cursor-pointer"
              >
                Ha, o‘chirish
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
