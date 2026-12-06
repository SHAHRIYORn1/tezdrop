import React, { useState, useEffect } from 'react';
import {
  Zap, Printer, Users, Cloud, ArrowRight, Lock, Clock,
  ShieldCheck, QrCode, History, PlusCircle, LogIn, BookOpen,
  Trash2, CheckCircle2
} from 'lucide-react';
import { getRecentRooms, getOwnerToken, setOwnerToken, saveRecentRoom } from '../utils';

export default function HomePage({ onEnterRoom }) {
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

  useEffect(() => {
    setRecentRooms(getRecentRooms());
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
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: roomName,
          retentionHours,
          privacyMode,
          pin
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Xatolik yuz berdi');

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

  return (
    <div className="min-h-screen bg-white text-slate-900 flex flex-col">
      {/* Full-Width Top Navigation */}
      <header className="border-b border-slate-200 bg-white sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-4">
          <button
            onClick={() => setActiveTab('join')}
            className="flex items-center gap-2.5 cursor-pointer"
          >
            <div className="w-9 h-9 rounded-xl bg-blue-600 flex items-center justify-center">
              <Zap className="w-5 h-5 text-white" />
            </div>
            <span className="font-bold text-xl tracking-tight text-slate-900">TezDrop</span>
          </button>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-1 bg-slate-50 p-1 rounded-xl border border-slate-200">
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
                      : 'text-slate-600 hover:text-blue-600 hover:bg-white'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Mobile Navigation Bar */}
        <div className="md:hidden border-t border-slate-200 px-2 py-1.5 flex items-center justify-around bg-slate-50 overflow-x-auto">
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
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer ${
                  isActive ? 'bg-blue-600 text-white' : 'text-slate-600'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>
      </header>

      {/* Main Content Area (Wide Container) */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-8 py-8 sm:py-12">
        {error && (
          <div className="mb-6 p-4 rounded-xl bg-blue-50 border border-blue-200 text-blue-800 text-sm font-medium flex items-center justify-between">
            <span>{error}</span>
            <button onClick={() => setError('')} className="text-blue-600 hover:underline text-xs cursor-pointer">
              Yopish
            </button>
          </div>
        )}

        {/* TAB 1: JOIN ROOM */}
        {activeTab === 'join' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-blue-50 border border-blue-200 text-xs font-semibold text-blue-700">
                <QrCode className="w-4 h-4" />
                Ro‘yxatdan o‘tishsiz • Real-time almashinuv
              </div>

              <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-slate-900 leading-tight">
                Fayl, matn va kodlarni <span className="text-blue-600">bir soniyada</span> uzating
              </h1>

              <p className="text-slate-600 text-base sm:text-lg max-w-2xl leading-relaxed">
                Telefondan kompyuterga, print-markazlarga yoki darsxonalarga Telegramga kirmasdan turib hujjat tashlang. Har bir xonada alohida QR-kod va jonli chat mavjud.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
                  <Printer className="w-6 h-6 text-blue-600 mb-2" />
                  <h3 className="font-semibold text-sm text-slate-900">Print Markazlari</h3>
                  <p className="text-xs text-slate-500 mt-1">Mijozlar QR-kod orqali hujjat tashlaydi, bir-birinikini ko‘rmaydi.</p>
                </div>
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
                  <Clock className="w-6 h-6 text-blue-600 mb-2" />
                  <h3 className="font-semibold text-sm text-slate-900">Avto-tozalash</h3>
                  <p className="text-xs text-slate-500 mt-1">1 soat, 1 kun yoki 7 kundan keyin xona avtomatik tozalanadi.</p>
                </div>
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
                  <ShieldCheck className="w-6 h-6 text-blue-600 mb-2" />
                  <h3 className="font-semibold text-sm text-slate-900">To‘liq Maxfiylik</h3>
                  <p className="text-xs text-slate-500 mt-1">PIN-kod va 1 martalik o‘qilgach o‘chib ketuvchi xabarlar.</p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="bg-white border-2 border-slate-200 rounded-3xl p-8 shadow-sm">
                <h2 className="text-2xl font-bold text-slate-900 mb-2">Xonaga Kirish</h2>
                <p className="text-sm text-slate-500 mb-6">
                  6 xonali xona kodini kiriting yoki yangi xona oching.
                </p>

                <form onSubmit={handleJoin} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-2">
                      Xona kodi
                    </label>
                    <input
                      type="text"
                      maxLength={8}
                      value={joinCode}
                      onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                      placeholder="A7K9M2"
                      className="w-full px-4 py-4 rounded-2xl bg-slate-50 border-2 border-slate-200 focus:border-blue-600 focus:bg-white focus:outline-none text-center text-2xl font-mono font-bold tracking-widest uppercase text-slate-900 placeholder-slate-400 transition"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full py-3.5 px-6 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-base transition flex items-center justify-center gap-2 cursor-pointer"
                  >
                    Xonaga kirish <ArrowRight className="w-5 h-5" />
                  </button>
                </form>

                <div className="mt-6 pt-6 border-t border-slate-200 flex items-center justify-between text-sm">
                  <span className="text-slate-500">Yangi xona kerakmi?</span>
                  <button
                    onClick={() => setActiveTab('create')}
                    className="font-semibold text-blue-600 hover:text-blue-700 flex items-center gap-1 cursor-pointer"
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
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-5 space-y-4">
              <h2 className="text-2xl font-bold text-slate-900">1. Tayyor shablonni tanlang</h2>
              <p className="text-sm text-slate-500">
                Vazifangizga mos shablonni bosing — barcha sozlamalar avtomatik to‘ldiriladi.
              </p>

              <div className="space-y-3 pt-2">
                <button
                  type="button"
                  onClick={() => applyPreset('print')}
                  className={`w-full p-5 rounded-2xl border-2 text-left transition cursor-pointer flex items-start gap-4 ${
                    privacyMode === 'dropbox'
                      ? 'border-blue-600 bg-blue-50/50'
                      : 'border-slate-200 bg-white hover:border-blue-300'
                  }`}
                >
                  <div className="w-11 h-11 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0">
                    <Printer className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="font-bold text-slate-900">Print Markazi / Qabulxona</div>
                    <div className="text-xs text-slate-600 mt-1 leading-relaxed">
                      Mijozlar QR-kod orqali fayl tashlaydi. <strong>Drop-box rejimi:</strong> mijozlar faqat o‘z yuborganini ko‘radi, egasi esa hammasini qabul qiladi.
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => applyPreset('class')}
                  className={`w-full p-5 rounded-2xl border-2 text-left transition cursor-pointer flex items-start gap-4 ${
                    privacyMode === 'public' && retentionHours === 1
                      ? 'border-blue-600 bg-blue-50/50'
                      : 'border-slate-200 bg-white hover:border-blue-300'
                  }`}
                >
                  <div className="w-11 h-11 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0">
                    <Users className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="font-bold text-slate-900">Darsxona / Jamoaviy Chat</div>
                    <div className="text-xs text-slate-600 mt-1 leading-relaxed">
                      Ochiq chat rejimi: ustoz va talabalar barcha tashlangan fayl, kod va linklarni birgalikda ko‘radi. 1 soatda tozalanadi.
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => applyPreset('cloud')}
                  className={`w-full p-5 rounded-2xl border-2 text-left transition cursor-pointer flex items-start gap-4 ${
                    retentionHours === 0
                      ? 'border-blue-600 bg-blue-50/50'
                      : 'border-slate-200 bg-white hover:border-blue-300'
                  }`}
                >
                  <div className="w-11 h-11 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0">
                    <Cloud className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="font-bold text-slate-900">Doimiy Shaxsiy Bulut</div>
                    <div className="text-xs text-slate-600 mt-1 leading-relaxed">
                      Xona doimiy ochiq turadi va fayllar o‘zingiz o‘chirmaguningizcha saqlanadi.
                    </div>
                  </div>
                </button>
              </div>
            </div>

            <div className="lg:col-span-7">
              <div className="bg-white border-2 border-slate-200 rounded-3xl p-6 sm:p-8">
                <h2 className="text-2xl font-bold text-slate-900 mb-6">2. Xona sozlamalari</h2>

                <form onSubmit={handleCreate} className="space-y-5">
                  <div>
                    <label className="block text-sm font-semibold text-slate-800 mb-2">Xona nomi</label>
                    <input
                      type="text"
                      value={roomName}
                      onChange={(e) => setRoomName(e.target.value)}
                      placeholder="Masalan: Print Markazi #1 yoki 204-auditoriya"
                      className="w-full px-4 py-3 rounded-xl bg-slate-50 border border-slate-300 focus:border-blue-600 focus:bg-white focus:outline-none text-sm text-slate-900"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    <div>
                      <label className="flex items-center gap-1.5 text-sm font-semibold text-slate-800 mb-2">
                        <Clock className="w-4 h-4 text-blue-600" /> Avto-tozalash muddati
                      </label>
                      <select
                        value={retentionHours}
                        onChange={(e) => setRetentionHours(Number(e.target.value))}
                        className="w-full px-4 py-3 rounded-xl bg-slate-50 border border-slate-300 focus:border-blue-600 focus:bg-white focus:outline-none text-sm text-slate-900"
                      >
                        <option value={1}>1 soatdan keyin</option>
                        <option value={24}>1 kundan keyin (24 soat)</option>
                        <option value={168}>7 kundan keyin</option>
                        <option value={0}>Hech qachon (Qo‘lda tozalash)</option>
                      </select>
                    </div>

                    <div>
                      <label className="flex items-center gap-1.5 text-sm font-semibold text-slate-800 mb-2">
                        <ShieldCheck className="w-4 h-4 text-blue-600" /> Maxfiylik rejimi
                      </label>
                      <select
                        value={privacyMode}
                        onChange={(e) => setPrivacyMode(e.target.value)}
                        className="w-full px-4 py-3 rounded-xl bg-slate-50 border border-slate-300 focus:border-blue-600 focus:bg-white focus:outline-none text-sm text-slate-900"
                      >
                        <option value="public">Ochiq Chat (Hamma ko‘radi)</option>
                        <option value="dropbox">Drop-box (Faqat egasi ko‘radi)</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="flex items-center gap-1.5 text-sm font-semibold text-slate-800 mb-2">
                      <Lock className="w-4 h-4 text-blue-600" /> PIN-kod (ixtiyoriy)
                    </label>
                    <input
                      type="text"
                      maxLength={10}
                      value={pin}
                      onChange={(e) => setPin(e.target.value)}
                      placeholder="Bo‘sh qoldirsangiz hamma kodi bilan kiradi"
                      className="w-full px-4 py-3 rounded-xl bg-slate-50 border border-slate-300 focus:border-blue-600 focus:bg-white focus:outline-none text-sm text-slate-900"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-4 px-6 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-base flex items-center justify-center gap-2 transition disabled:opacity-50 cursor-pointer"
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
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-2xl font-bold text-slate-900">Xonalarim va Oxirgi Tashriflar</h2>
                <p className="text-sm text-slate-500">Siz yaratgan yoki kirgan xonalar ro‘yxati</p>
              </div>
              <button
                onClick={() => setActiveTab('create')}
                className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold flex items-center gap-2 self-start cursor-pointer"
              >
                <PlusCircle className="w-4 h-4" /> Yangi xona ochish
              </button>
            </div>

            {recentRooms.length === 0 ? (
              <div className="p-12 rounded-3xl border-2 border-dashed border-slate-200 text-center">
                <History className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                <h3 className="text-lg font-semibold text-slate-800">Hozircha xonalar yo‘q</h3>
                <p className="text-sm text-slate-500 mt-1 mb-5">Yangi xona yarating yoki kod orqali kiring.</p>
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
                    className="p-5 rounded-2xl border border-slate-200 bg-white hover:border-blue-400 transition flex flex-col justify-between gap-4"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-bold text-slate-900 text-lg">{r.name}</h3>
                        <p className="text-xs font-mono text-slate-500 mt-0.5">Kod: {r.code}</p>
                      </div>
                      <span
                        className={`text-xs font-semibold px-2.5 py-1 rounded-full ${
                          r.isOwner
                            ? 'bg-blue-600 text-white'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {r.isOwner ? 'Egasi' : 'Mehmon'}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                      <button
                        onClick={() => onEnterRoom(r.code)}
                        className="flex-1 py-2 px-3 rounded-xl bg-blue-50 hover:bg-blue-600 text-blue-700 hover:text-white text-sm font-semibold transition cursor-pointer"
                      >
                        Xonaga kirish
                      </button>
                      <button
                        onClick={() => removeRecentRoom(r)}
                        className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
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
          <div className="space-y-8">
            <div>
              <h2 className="text-3xl font-bold text-slate-900">TezDrop qanday ishlaydi?</h2>
              <p className="text-slate-500 mt-1">Har xil vaziyatlar uchun qulay va xavfsiz yechimlar</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="p-6 rounded-3xl border border-slate-200 bg-slate-50 space-y-3">
                <div className="w-10 h-10 rounded-xl bg-blue-600 text-white font-bold flex items-center justify-center">1</div>
                <h3 className="text-lg font-bold text-slate-900">Xona oching</h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Print markazi yoki darsxona uchun xona oching. Avtomatik tozalash vaqtini (masalan, 24 soat) va maxfiylik rejimini belgilang.
                </p>
              </div>

              <div className="p-6 rounded-3xl border border-slate-200 bg-slate-50 space-y-3">
                <div className="w-10 h-10 rounded-xl bg-blue-600 text-white font-bold flex items-center justify-center">2</div>
                <h3 className="text-lg font-bold text-slate-900">QR-kodni ulashing</h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Xona ichidagi QR-kodni ekranda ko‘rsating yoki chop etib stolga qo‘ying. Mijozlar hech qanday ilovasiz skaner qilib kiradi.
                </p>
              </div>

              <div className="p-6 rounded-3xl border border-slate-200 bg-slate-50 space-y-3">
                <div className="w-10 h-10 rounded-xl bg-blue-600 text-white font-bold flex items-center justify-center">3</div>
                <h3 className="text-lg font-bold text-slate-900">Jonli qabul qiling</h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Mijozlar ismini yozib fayl, rasm yoki matn yuboradi — sizning ekraningizda darhol chat ko‘rinishida ovozli signal bilan chiqadi.
                </p>
              </div>
            </div>

            <div className="p-6 sm:p-8 rounded-3xl bg-blue-50 border border-blue-200">
              <h3 className="text-xl font-bold text-slate-900 mb-4 flex items-center gap-2">
                <CheckCircle2 className="w-6 h-6 text-blue-600" /> Drop-box (Faqat egasi ko‘rsin) rejimi nima?
              </h3>
              <p className="text-sm text-slate-700 leading-relaxed max-w-4xl">
                Agar siz Print markazi ochgan bo‘lsangiz, mijozlar pasport yoki shaxsiy hujjatlarini yuborishadi. <strong>Drop-box</strong> rejimini yoqsangiz, har bir mijoz faqat o‘zi yuborgan fayllarni ko‘radi — boshqa mijozlarning hujjatlarini ko‘ra olmaydi. Siz esa xona egasi sifatida hamma mijozlarning fayllarini bitta chatda ko‘rib, chop etib berasiz.
              </p>
            </div>
          </div>
        )}
      </main>

      {/* Custom Confirm Delete Modal */}
      {confirmRoom && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-3xl p-6 max-w-sm w-full shadow-xl">
            <h3 className="text-lg font-bold text-slate-900 mb-2">Xonani o‘chirish</h3>
            <p className="text-sm text-slate-600 mb-6">
              <strong>"{confirmRoom.name}"</strong> xonasi va undagi barcha fayllar serverdan butunlay o‘chiriladi. Boshqa hech kim bu kod bilan kira olmaydi.
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => setConfirmRoom(null)}
                className="flex-1 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-semibold cursor-pointer"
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
