import { useEffect, useRef, useCallback, useState, useReducer } from 'react';
import { connectSocket, getSocket } from '@/src/lib/socketClient';

export interface Notification {
  id: string;
  shopId: string;
  title: string;
  message: string;
  type: 'info' | 'success' | 'warning' | 'error';
  referenceId: string | null;
  referenceType: string | null;
  deepLink: string | null;
  readAt: string | null;
  createdAt: string;
}

type ConnectionStatus = 'connecting' | 'live' | 'fallback' | 'offline';

const FALLBACK_POLL_MS = 60_000; // only fires when socket is offline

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
  | { type: 'MARK_READ'; payload: { id: string; now: string } }
  | { type: 'MARK_ALL'; payload: { now: string } };

interface NotifState {
  notifications: Notification[];
  unreadCount: number;
  isLoading: boolean;
}


function sortNotifications(rows: Notification[]) {
  return [...rows].sort(
    (left, right) => new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime()
  );
}

function mergeNotification(existing: Notification[], incoming: Notification) {
  const byId = new Map(existing.map((row) => [row.id, row]));
  byId.set(incoming.id, incoming);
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
      const notifications = mergeNotification(state.notifications, action.payload);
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
  const socketLive = useRef(false);

  const fetchNotifications = useCallback(async () => {
    if (!shopId) return;
    try {
      const res = await fetch(`/api/v1/notifications?limit=30&unreadFirst=true`, {
        headers: { 'x-shop-id': shopId },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      setConnStatus('live');
      dispatch({ type: 'LOADED', payload: json.data });
    } catch {
      setConnStatus('fallback');
    }
  }, [shopId]);

  // Initial fetch
  useEffect(() => {
    if (!shopId) return;
    fetchNotifications();
  }, [shopId, fetchNotifications]);

  // Socket: real-time + connection tracking
  useEffect(() => {
    if (!shopId) return;

    const socket = connectSocket();

    const onConnect = () => {
      socketLive.current = true;
      setConnStatus('live');
    };
    const onDisconnect = () => {
      socketLive.current = false;
      setConnStatus('fallback');
    };
    const notifHandler = (data: { notification: Notification }) => {
      dispatch({ type: 'NEW', payload: data.notification });
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('notification:new', notifHandler);

    if (socket.connected) {
      socketLive.current = true;
      setConnStatus('live');
    }

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('notification:new', notifHandler);
    };
  }, [shopId]);

  // Fallback poll — only ticks when socket is offline
  useEffect(() => {
    if (!shopId) return;

    const timer = setInterval(() => {
      if (!socketLive.current) {
        fetchNotifications();
      }
    }, FALLBACK_POLL_MS);

    return () => clearInterval(timer);
  }, [shopId, fetchNotifications]);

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
