import React, { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react';
import { useAuth } from './AuthContext';

const WSContext = createContext(null);

export function WSProvider({ children }) {
  const { user } = useAuth();
  const ws = useRef(null);
  const [connected, setConnected] = useState(false);
  const listeners = useRef({});
  const reconnectTimer = useRef(null);

  const connect = useCallback(() => {
    const token = localStorage.getItem('ss_token');
    if (!token || !user) return;

    const protocol = window.location.protocol === 'https:' ? 'wss' : 'ws';
    const host = window.location.host;
    ws.current = new WebSocket(`${protocol}://${host}/ws?token=${token}`);

    ws.current.onopen = () => setConnected(true);
    ws.current.onclose = () => {
      setConnected(false);
      reconnectTimer.current = setTimeout(connect, 3000);
    };
    ws.current.onerror = () => ws.current?.close();
    ws.current.onmessage = (e) => {
      try {
        const msg = JSON.parse(e.data);
        const handlers = listeners.current[msg.type] || [];
        handlers.forEach(fn => fn(msg));
        // Global handlers
        const allHandlers = listeners.current['*'] || [];
        allHandlers.forEach(fn => fn(msg));
      } catch {}
    };
  }, [user]);

  useEffect(() => {
    if (user) connect();
    return () => {
      clearTimeout(reconnectTimer.current);
      ws.current?.close();
    };
  }, [user, connect]);

  const send = useCallback((data) => {
    if (ws.current?.readyState === WebSocket.OPEN) {
      ws.current.send(JSON.stringify(data));
    }
  }, []);

  const on = useCallback((type, fn) => {
    if (!listeners.current[type]) listeners.current[type] = [];
    listeners.current[type].push(fn);
    return () => {
      listeners.current[type] = listeners.current[type].filter(h => h !== fn);
    };
  }, []);

  return (
    <WSContext.Provider value={{ connected, send, on }}>
      {children}
    </WSContext.Provider>
  );
}

export const useWS = () => useContext(WSContext);
