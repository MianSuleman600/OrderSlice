'use client';

import { useEffect, useState } from 'react';
import { getSocket, connectSocket } from '@/src/lib/socketClient';
import { useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';

export function useOrderRealtime() {
  const queryClient = useQueryClient();
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    const socket = connectSocket();

    socket.on('connect', () => setConnected(true));
    socket.on('disconnect', () => setConnected(false));

    socket.on('order:new', () => {
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-analytics'] });
      toast.success('New order received!', { duration: 5000 });
    });

    socket.on('order:status', (data) => {
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      queryClient.invalidateQueries({ queryKey: ['order', data.orderId] });
    });

    return () => {
      socket.off('connect');
      socket.off('disconnect');
      socket.off('order:new');
      socket.off('order:status');
    };
  }, [queryClient]);

  return { connected };
}
