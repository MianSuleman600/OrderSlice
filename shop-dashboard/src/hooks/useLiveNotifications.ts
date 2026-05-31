import { useEffect, useRef, useCallback, useState, useReducer } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { getRealtimeSupabaseClient } from '@/lib/realtimeSupabase';

export interface Notification {
  id: string;
  shopId: string;
  title: string;
  message: string;
  type: 'info' | 'warning' | 'error';
  referenceId: string | null;
  referenceType: string | null;
  readAt: string | null;
  createdAt: string;
}

type ConnectionStatus = 'connecting' | 'live' | 'fallback' | 'offline';

interface UseLiveNotificationsReturn {
  notifications: Notification[];
  unreadCount: number;
  isLoading: boolean;
  status: ConnectionStatus;
  markAsRead: (id: string) => Promise<void>;
  markAllAsRead: () => Promise<void>;
}

type NotifAction =
  | { type: 'LOADED'; payload: Notification[] }
  | { type: 'NEW'; payload: Notification }
  | { type: 'NEW_MANY'; payload: Notification[] }
  | { type: 'MARK_READ'; payload: { id: string; now: string } }
  | { type: 'MARK_ALL'; payload: { now: string } };

interface NotifState {
  notifications: Notification[];
  unreadCount: number;
  isLoading: boolean;
}

const FALLBACK_POLL_MS = 15_000;
const BATCH_FLUSH_MS = 1200;
const FETCH_BACKOFF_BASE_MS = 5_000;
const FETCH_BACKOFF_MAX_MS = 120_000;

function sortNotifications(rows: Notification[]) {
  return [...rows].sort(
    (left, right) => new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime()
  );
}

function mergeNotifications(existing: Notification[], incoming: Notification[]) {
  const byId = new Map(existing.map((row) => [row.id, row]));

  for (const row of incoming) {
    byId.set(row.id, row);
  }

  return sortNotifications(Array.from(byId.values())).slice(0, 50);
}

function reducer(state: NotifState, action: NotifAction): NotifState {
  switch (action.type) {
    case 'LOADED': {
      const rows = sortNotifications(action.payload).slice(0, 50);
      return {
        notifications: rows,
        unreadCount: rows.filter((n) => !n.readAt).length,
        isLoading: false,
      };
    }

    case 'NEW': {
      const notifications = mergeNotifications(state.notifications, [action.payload]);
      return {
        ...state,
        notifications,
        unreadCount: notifications.filter((n) => !n.readAt).length,
      };
    }

    case 'NEW_MANY': {
      const notifications = mergeNotifications(state.notifications, action.payload);
      return {
        ...state,
        notifications,
        unreadCount: notifications.filter((n) => !n.readAt).length,
      };
    }

    case 'MARK_READ': {
      const notifications = state.notifications.map((n) =>
        n.id === action.payload.id && !n.readAt
          ? { ...n, readAt: action.payload.now }
          : n
      );
      return {
        ...state,
        notifications,
        unreadCount: notifications.filter((n) => !n.readAt).length,
      };
    }

    case 'MARK_ALL': {
      const notifications = state.notifications.map((n) => ({
        ...n,
        readAt: n.readAt ?? action.payload.now,
      }));
      return {
        ...state,
        notifications,
        unreadCount: 0,
      };
    }

    default:
      return state;
  }
}

export function useLiveNotifications(
  shopId: string | undefined,
): UseLiveNotificationsReturn {
  const [state, dispatch] = useReducer(reducer, {
    notifications: [],
    unreadCount: 0,
    isLoading: true,
  });
  const [connStatus, setConnStatus] = useState<ConnectionStatus>('connecting');
  const channelRef = useRef<RealtimeChannel | null>(null);
  const flushTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingInsertRef = useRef<Notification[]>([]);
  const consecutiveFetchFailuresRef = useRef(0);
  const nextFetchAllowedAtRef = useRef(0);
  const queryClient = useQueryClient();

  const flushPendingNotifications = useCallback(() => {
    if (flushTimerRef.current) {
      clearTimeout(flushTimerRef.current);
      flushTimerRef.current = null;
    }

    if (pendingInsertRef.current.length === 0) {
      return;
    }

    const nextBatch = sortNotifications(pendingInsertRef.current).slice(0, 50);
    pendingInsertRef.current = [];
    dispatch({ type: 'NEW_MANY', payload: nextBatch });
  }, []);

  const enqueueNotifications = useCallback(
    (rows: Notification[]) => {
      if (rows.length === 0) return;

      const pendingById = new Map(pendingInsertRef.current.map((row) => [row.id, row]));
      for (const row of rows) {
        pendingById.set(row.id, row);
      }
      pendingInsertRef.current = Array.from(pendingById.values());

      if (!flushTimerRef.current) {
        flushTimerRef.current = setTimeout(() => {
          flushPendingNotifications();
        }, BATCH_FLUSH_MS);
      }
    },
    [flushPendingNotifications]
  );

  const fetchNotifications = useCallback(async () => {
    if (!shopId) return;
    const now = Date.now();
    if (now < nextFetchAllowedAtRef.current) return;

    try {
      const res = await fetch(`/api/v1/notifications?limit=30&unreadFirst=true`, {
        headers: { 'x-shop-id': shopId },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      consecutiveFetchFailuresRef.current = 0;
      nextFetchAllowedAtRef.current = 0;
      dispatch({ type: 'LOADED', payload: json.data });
    } catch {
      consecutiveFetchFailuresRef.current += 1;
      const backoffMs = Math.min(
        FETCH_BACKOFF_MAX_MS,
        FETCH_BACKOFF_BASE_MS * 2 ** Math.max(0, consecutiveFetchFailuresRef.current - 1)
      );
      nextFetchAllowedAtRef.current = Date.now() + backoffMs;
      setConnStatus('offline');
      dispatch({ type: 'LOADED', payload: [] });
    }
  }, [shopId]);

  useEffect(() => {
    if (!shopId) return;

    const supabase = getRealtimeSupabaseClient();
    let pollTimer: ReturnType<typeof setInterval> | null = null;
    const startPolling = () => {
      if (pollTimer) clearInterval(pollTimer);
      pollTimer = setInterval(() => {
        void fetchNotifications();
      }, FALLBACK_POLL_MS);
    };

    if (!supabase) {
      setConnStatus('fallback');
      fetchNotifications();
      startPolling();

      return () => {
        if (pollTimer) clearInterval(pollTimer);
        flushPendingNotifications();
      };
    }

    const channel = supabase.channel(`shop:${shopId}`);
    channelRef.current = channel;

    channel
      .on(
        'broadcast',
        { event: 'order:created' },
        () => {
          void fetchNotifications();
        }
      )
      .on(
        'broadcast',
        { event: 'order:status_changed' },
        () => {
          void fetchNotifications();
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: `shop_id=eq.${shopId}`,
        },
        (payload) => {
          enqueueNotifications([payload.new as Notification]);
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'notifications',
          filter: `shop_id=eq.${shopId}`,
        },
        (payload) => {
          const updated = payload.new as Notification;
          if (updated.readAt) {
            dispatch({
              type: 'MARK_READ',
              payload: { id: updated.id, now: updated.readAt },
            });
          }
        }
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          setConnStatus('live');
          if (pollTimer) {
            clearInterval(pollTimer);
            pollTimer = null;
          }
          return;
        }

        if (status === 'TIMED_OUT' || status === 'CLOSED') {
          setConnStatus('fallback');
          startPolling();
          return;
        }

        if (status === 'CHANNEL_ERROR') {
          setConnStatus('offline');
          startPolling();
        }
      });

    fetchNotifications();

    return () => {
      supabase.removeChannel(channel);
      if (pollTimer) clearInterval(pollTimer);
      flushPendingNotifications();
    };
  }, [shopId, fetchNotifications, enqueueNotifications, flushPendingNotifications, queryClient]);

  const markAsRead = useCallback(
    async (id: string) => {
      const now = new Date().toISOString();
      dispatch({ type: 'MARK_READ', payload: { id, now } });

      try {
        await fetch(`/api/v1/notifications/${id}/read`, {
          method: 'PATCH',
          headers: { 'x-shop-id': shopId! },
        });
      } catch {
        fetchNotifications();
      }
    },
    [shopId, fetchNotifications]
  );

  const markAllAsRead = useCallback(async () => {
    const now = new Date().toISOString();
    dispatch({ type: 'MARK_ALL', payload: { now } });

    try {
      await fetch(`/api/v1/notifications/read-all`, {
        method: 'PATCH',
        headers: { 'x-shop-id': shopId! },
      });
    } catch {
      fetchNotifications();
    }
  }, [shopId, fetchNotifications]);

  return {
    notifications: state.notifications,
    unreadCount: state.unreadCount,
    isLoading: state.isLoading,
    status: connStatus,
    markAsRead,
    markAllAsRead,
  };
}
