import React, { useState, useEffect } from 'react';
import HomePage from './components/HomePage';
import RoomPage from './components/RoomPage';
import { getTheme, applyTheme } from './utils';

export default function App() {
  const [theme, setTheme] = useState(() => {
    const t = getTheme();
    applyTheme(t);
    return t;
  });

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    applyTheme(next);
  };

  const [activeRoom, setActiveRoom] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('room')?.toUpperCase() || '';
  });

  useEffect(() => {
    const handlePop = () => {
      const params = new URLSearchParams(window.location.search);
      setActiveRoom(params.get('room')?.toUpperCase() || '');
    };
    window.addEventListener('popstate', handlePop);
    return () => window.removeEventListener('popstate', handlePop);
  }, []);

  const enterRoom = (code) => {
    const upper = code.toUpperCase();
    const url = new URL(window.location.href);
    url.searchParams.set('room', upper);
    window.history.pushState({}, '', url);
    setActiveRoom(upper);
  };

  const goHome = () => {
    const url = new URL(window.location.href);
    url.searchParams.delete('room');
    window.history.pushState({}, '', url);
    setActiveRoom('');
  };

  if (activeRoom) {
    return <RoomPage code={activeRoom} onBack={goHome} theme={theme} onToggleTheme={toggleTheme} />;
  }

  return <HomePage onEnterRoom={enterRoom} theme={theme} onToggleTheme={toggleTheme} />;
}
