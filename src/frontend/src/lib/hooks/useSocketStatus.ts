'use client';

import { useState, useEffect, useRef } from 'react';
import { getSocket } from '../socket';

interface SocketStatus {
  isConnected: boolean;
  isReconnecting: boolean;
  reconnectAttempt: number;
}

export function useSocketStatus(): SocketStatus {
  const [status, setStatus] = useState<SocketStatus>({
    isConnected: false,
    isReconnecting: false,
    reconnectAttempt: 0,
  });
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    const socket = getSocket();

    const update = (patch: Partial<SocketStatus>) => {
      if (mountedRef.current) {
        setStatus((prev) => ({ ...prev, ...patch }));
      }
    };

    const onConnect = () =>
      update({ isConnected: true, isReconnecting: false, reconnectAttempt: 0 });
    const onDisconnect = () => update({ isConnected: false });
    const onReconnectAttempt = (attempt: number) =>
      update({ isReconnecting: true, reconnectAttempt: attempt });
    const onReconnect = () =>
      update({ isReconnecting: false, reconnectAttempt: 0, isConnected: true });
    const onReconnectFailed = () =>
      update({ isReconnecting: false, reconnectAttempt: 0 });

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.io.on('reconnect_attempt', onReconnectAttempt);
    socket.io.on('reconnect', onReconnect);
    socket.io.on('reconnect_failed', onReconnectFailed);

    if (socket.connected) {
      update({ isConnected: true });
    }

    return () => {
      mountedRef.current = false;
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.io.off('reconnect_attempt', onReconnectAttempt);
      socket.io.off('reconnect', onReconnect);
      socket.io.off('reconnect_failed', onReconnectFailed);
    };
  }, []);

  return status;
}
