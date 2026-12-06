import React, { useState, useEffect } from 'react';
import HomePage from './components/HomePage';
import RoomPage from './components/RoomPage';

export default function App() {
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
    return <RoomPage code={activeRoom} onBack={goHome} />;
  }

  return <HomePage onEnterRoom={enterRoom} />;
}
