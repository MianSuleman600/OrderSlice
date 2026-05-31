// src/features/orders/hooks/useLiveOrders.ts
'use client';

import { useEffect, useRef, useCallback, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { getRealtimeSupabaseClient } from "@/lib/realtimeSupabase";
import { ordersService } from "../services/ordersService";
import type { Order } from "../schemas/orderSchemas";
import { useQuery, useQueryClient } from '@tanstack/react-query';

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
    queryKey: ['orders'],
    queryFn: () => ordersService.getOrders({
      limit: initialLimit,
      ...(filterStatus ? { status: filterStatus } : {}),
      ...(filterType ? { orderType: filterType } : {}),
    }),
    staleTime: ORDERS_STALE_TIME,
    enabled: Boolean(shopId),
    retry: 2,
  });

  const channelRef = useRef<RealtimeChannel | null>(null);

  useEffect(() => {
    if (!shopId) return;

    const supabase = getRealtimeSupabaseClient();
    let pollTimer: ReturnType<typeof setInterval> | null = null;

    const startPolling = () => {
      if (pollTimer) clearInterval(pollTimer);
      pollTimer = setInterval(() => {
        queryClient.invalidateQueries({ queryKey: ['orders'] });
      }, FALLBACK_POLL_MS);
    };

    if (!supabase) {
      setConnectionStatus("fallback");
      startPolling();
      return () => {
        if (pollTimer) clearInterval(pollTimer);
      };
    }

    const channel = supabase.channel(`shop:${shopId}`);
    channelRef.current = channel;

    channel
      .on("broadcast", { event: "order:created" }, () => {
        queryClient.invalidateQueries({ queryKey: ['orders'] });
      })
      .on("broadcast", { event: "order:status_changed" }, () => {
        queryClient.invalidateQueries({ queryKey: ['orders'] });
      })
      .subscribe((subscriptionStatus) => {
        if (subscriptionStatus === "SUBSCRIBED") {
          setConnectionStatus("live");
        } else if (subscriptionStatus === "TIMED_OUT" || subscriptionStatus === "CLOSED") {
          setConnectionStatus("fallback");
          startPolling();
        } else if (subscriptionStatus === "CHANNEL_ERROR") {
          setConnectionStatus("offline");
          startPolling();
        }
      });

    return () => {
      supabase.removeChannel(channel);
      if (pollTimer) clearInterval(pollTimer);
    };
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
