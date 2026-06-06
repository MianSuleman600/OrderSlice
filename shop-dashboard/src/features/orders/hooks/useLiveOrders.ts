// src/features/orders/hooks/useLiveOrders.ts
'use client';

import { useEffect, useRef, useCallback, useState } from "react";
import toast from "react-hot-toast";
import { connectSocket } from "@/src/lib/socketClient";
import { ordersService } from "../services/ordersService";
import type { Order } from "../schemas/orderSchemas";
import { useQuery, useQueryClient } from '@tanstack/react-query';

/** Plays a short attention beep for a new order (best-effort; browsers may block
 *  audio until the user has interacted with the page). */
function playNewOrderChime() {
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.type = "sine";
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.3, ctx.currentTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.4);
    osc.start();
    osc.stop(ctx.currentTime + 0.42);
    osc.onended = () => ctx.close().catch(() => {});
  } catch {
    /* audio not available — silent fallback */
  }
}

type ConnectionStatus = "connecting" | "live" | "fallback" | "offline";

interface UseLiveOrdersOptions {
  filterStatus?: string;
  filterType?: string;
  initialLimit?: number;
}

interface UseLiveOrdersReturn {
  orders: Order[];
  status: ConnectionStatus;
  isLoading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
}

const FALLBACK_POLL_MS = 15000;
const ORDERS_STALE_TIME = 10_000;

export function useLiveOrders(
  shopId: string | undefined,
  options: UseLiveOrdersOptions = {},
): UseLiveOrdersReturn {
  const { filterStatus, filterType, initialLimit = 50 } = options;

  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>("connecting");

  const queryClient = useQueryClient();

  const { data, isLoading, error } = useQuery({
    queryKey: ['orders', shopId, initialLimit, filterStatus ?? null, filterType ?? null],
    queryFn: () => ordersService.getOrders({
      limit: initialLimit,
      ...(filterStatus ? { status: filterStatus } : {}),
      ...(filterType ? { orderType: filterType } : {}),
    }),
    staleTime: ORDERS_STALE_TIME,
    enabled: Boolean(shopId),
    retry: 2,
  });

  // Socket: listen for real-time order events
  useEffect(() => {
    if (!shopId) return;

    const socket = connectSocket();
    setConnectionStatus("live");

    const handleOrderNew = (data: { order: { totalAmount?: number } }) => {
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      playNewOrderChime();
      const total = data?.order?.totalAmount;
      toast.success(
        total != null ? `New order received — Rs ${total}` : "New order received!",
        { icon: "🛎️", duration: 6000 },
      );
    };

    const handleOrderStatus = () => {
      queryClient.invalidateQueries({ queryKey: ['orders'] });
    };

    socket.on('order:new', handleOrderNew);
    socket.on('order:status', handleOrderStatus);

    return () => {
      socket.off('order:new', handleOrderNew);
      socket.off('order:status', handleOrderStatus);
    };
  }, [shopId, queryClient]);

  // Polling fallback
  useEffect(() => {
    if (!shopId) return;

    const pollTimer = setInterval(() => {
      queryClient.invalidateQueries({ queryKey: ['orders'] });
    }, FALLBACK_POLL_MS);

    return () => clearInterval(pollTimer);
  }, [shopId, queryClient]);

  const refresh = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: ['orders'] });
  }, [queryClient]);

  return {
    orders: data ?? [],
    status: connectionStatus,
    isLoading: isLoading || !shopId,
    error: error ? (error instanceof Error ? error.message : "Failed to load orders") : null,
    refresh,
  };
}
