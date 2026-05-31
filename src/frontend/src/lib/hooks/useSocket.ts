'use client';

import { useEffect, useState, useRef, useCallback } from 'react';
import { connectSocket, disconnectSocket } from '../socket';

interface UseSocketOptions<T> {
  room?: string;
  event: string;
  initialData?: T;
}

export function useSocket<T>({ room, event, initialData }: UseSocketOptions<T>) {
  const [data, setData] = useState<T | undefined>(initialData);
  const [isConnected, setIsConnected] = useState(false);
  const [isReconnecting, setIsReconnecting] = useState(false);
  const [reconnectAttempt, setReconnectAttempt] = useState(0);
  const mountedRef = useRef(true);

  const reset = useCallback(() => {
    setData(initialData);
  }, [initialData]);

  useEffect(() => {
    mountedRef.current = true;
    const socket = connectSocket();

    const onConnect = () => {
      if (!mountedRef.current) return;
      setIsConnected(true);
      setIsReconnecting(false);
      setReconnectAttempt(0);
      if (room) {
        socket.emit('join', room);
      }
    };

    const onDisconnect = () => {
      if (!mountedRef.current) return;
      setIsConnected(false);
    };

    const onReconnectAttempt = (attempt: number) => {
      if (!mountedRef.current) return;
      setIsReconnecting(true);
      setReconnectAttempt(attempt);
    };

    const onReconnect = () => {
      if (!mountedRef.current) return;
      setIsReconnecting(false);
      setReconnectAttempt(0);
      setIsConnected(true);
    };

    const onReconnectFailed = () => {
      if (!mountedRef.current) return;
      setIsReconnecting(false);
      setReconnectAttempt(0);
    };

    const onEvent = (payload: T) => {
      if (!mountedRef.current) return;
      setData(payload);
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.io.on('reconnect_attempt', onReconnectAttempt);
    socket.io.on('reconnect', onReconnect);
    socket.io.on('reconnect_failed', onReconnectFailed);
    socket.on(event, onEvent);

    if (socket.connected) {
      onConnect();
    }

    return () => {
      mountedRef.current = false;
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.io.off('reconnect_attempt', onReconnectAttempt);
      socket.io.off('reconnect', onReconnect);
      socket.io.off('reconnect_failed', onReconnectFailed);
      socket.off(event, onEvent);
      if (room) {
        socket.emit('leave', room);
      }
    };
  }, [room, event]);

  return { data, isConnected, isReconnecting, reconnectAttempt, reset };
}
