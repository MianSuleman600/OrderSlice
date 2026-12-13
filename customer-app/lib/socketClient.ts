'use client';

import { io, Socket } from 'socket.io-client';

let socket: Socket | null = null;

export function getSocket(): Socket {
  if (!socket) {
    const origin = process.env.NEXT_PUBLIC_SAME_ORIGIN_API === '1'
      ? undefined
      : process.env.NEXT_PUBLIC_API_URL?.replace('/api/v1/customer', '') || 'http://localhost:4000';
    socket = io(origin, {
      withCredentials: true,
      auth: { audience: 'customer' },
      transports: ['websocket', 'polling'],
      autoConnect: false,
    });
  }
  return socket;
}

export function connectSocket(token?: string) {
  const s = getSocket();
  if (s.connected) return s;

  s.auth = { audience: 'customer', ...(token ? { token } : {}) };

  s.connect();
  return s;
}

export function disconnectSocket() {
  if (socket) {
    socket.disconnect();
  }
}
