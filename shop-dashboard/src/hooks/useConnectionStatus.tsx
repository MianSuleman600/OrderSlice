'use client';

import { createContext, useContext, useEffect, useState, useCallback, useRef, ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Wifi, WifiOff, RefreshCw, AlertCircle, Activity } from 'lucide-react';
import { toast } from 'sonner';
import { getSocket } from '@/src/lib/socketClient';

export type ConnectionStatus = 'connected' | 'connecting' | 'disconnected' | 'reconnecting';
export type ConnectionQuality = 'great' | 'okay' | 'unstable' | 'offline';

interface ConnectionEvent {
  type: 'disconnect' | 'reconnect' | 'quality_drop';
  timestamp: string;
  duration?: number;
}

interface ConnectionState {
  status: ConnectionStatus;
  quality: ConnectionQuality;
  latency: number | null;
  lastConnected: Date | null;
  consecutiveFailures: number;
  isRetrying: boolean;
  retryAt: Date | null;
  history: ConnectionEvent[];
}

interface ConnectionContextValue extends ConnectionState {
  setStatus: (status: ConnectionStatus) => void;
  triggerReconnect: () => void;
  retryCount: number;
  maxRetries: number;
}

const ConnectionContext = createContext<ConnectionContextValue | null>(null);

const MAX_RETRIES = 5;
const BASE_RETRY_DELAY = 1000;
const MAX_RETRY_DELAY = 30000;
const HEALTH_CHECK_INTERVAL = 30000;
const LATENCY_SAMPLES = 3;
const QUALITY_FAILURE_THRESHOLD = 3;
const HISTORY_KEY = 'orderslice-connection-history';

const API_ORIGIN = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000')
  .replace('/api/v1', '')
  .replace(/\/+$/, '');

function loadHistory(): ConnectionEvent[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveHistory(events: ConnectionEvent[]) {
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(events.slice(-50)));
  } catch {}
}

function calculateRetryDelay(failures: number) {
  return Math.min(BASE_RETRY_DELAY * Math.pow(2, failures), MAX_RETRY_DELAY) + Math.random() * 1000;
}

interface ConnectionProviderProps {
  children: ReactNode;
}

export function ConnectionProvider({ children }: ConnectionProviderProps) {
  const queryClient = useQueryClient();
  const [state, setState] = useState<ConnectionState>({
    status: 'connecting',
    quality: 'okay',
    latency: null,
    lastConnected: null,
    consecutiveFailures: 0,
    isRetrying: false,
    retryAt: null,
    history: [],
  });

  const retryTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const healthIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const latencySamplesRef = useRef<number[]>([]);
  const disconnectStartRef = useRef<number | null>(null);
  const wasConnectedRef = useRef(false);
  const historyRef = useRef<ConnectionEvent[]>(loadHistory());

  const updateQuality = useCallback((latency: number | null, failures: number) => {
    setState(prev => {
      let quality: ConnectionQuality = 'great';
      if (prev.status === 'disconnected') quality = 'offline';
      else if (failures >= QUALITY_FAILURE_THRESHOLD) quality = 'unstable';
      else if (latency === null || latency > 800) quality = 'okay';
      else if (latency > 300) quality = 'okay';

      if (quality !== prev.quality && quality === 'unstable' && prev.quality !== 'offline') {
        historyRef.current = [
          { type: 'quality_drop', timestamp: new Date().toISOString() },
          ...historyRef.current,
        ];
        saveHistory(historyRef.current);
      }

      return { ...prev, quality, latency };
    });
  }, []);

  // ── Health check ping ─────────────────────────────────────────────────────
  useEffect(() => {
    const ping = async () => {
      const start = performance.now();
      try {
        const controller = new AbortController();
        const id = setTimeout(() => controller.abort(), 5000);

        await fetch(`${API_ORIGIN}/api/v1/`, {
          method: 'HEAD',
          signal: controller.signal,
          cache: 'no-store',
        });
        clearTimeout(id);

        const elapsed = performance.now() - start;
        latencySamplesRef.current = [...latencySamplesRef.current.slice(-(LATENCY_SAMPLES - 1)), elapsed];
        const avgLatency = Math.round(
          latencySamplesRef.current.reduce((a, b) => a + b, 0) / latencySamplesRef.current.length
        );

        setState(prev => {
          if (prev.status === 'disconnected' || prev.status === 'reconnecting') {
            historyRef.current = [
              {
                type: 'reconnect',
                timestamp: new Date().toISOString(),
                duration: disconnectStartRef.current ? Date.now() - disconnectStartRef.current : undefined,
              },
              ...historyRef.current,
            ];
            saveHistory(historyRef.current);
            disconnectStartRef.current = null;
          }

          return {
            ...prev,
            status: 'connected',
            latency: avgLatency,
            lastConnected: new Date(),
            consecutiveFailures: 0,
            isRetrying: false,
            retryAt: null,
          };
        });

        wasConnectedRef.current = true;
        updateQuality(avgLatency, 0);
      } catch {
        setState(prev => {
          const newFailures = prev.consecutiveFailures + 1;

          if (newFailures >= MAX_RETRIES) {
            if (wasConnectedRef.current && disconnectStartRef.current === null) {
              disconnectStartRef.current = Date.now();
              historyRef.current = [
                { type: 'disconnect', timestamp: new Date().toISOString() },
                ...historyRef.current,
              ];
              saveHistory(historyRef.current);
            }

            return {
              ...prev,
              status: 'disconnected',
              quality: 'offline',
              consecutiveFailures: newFailures,
              isRetrying: false,
              latency: null,
            };
          }

          const retryDelay = calculateRetryDelay(newFailures);
          const retryAt = new Date(Date.now() + retryDelay);

          return {
            ...prev,
            status: 'reconnecting',
            quality: 'unstable',
            consecutiveFailures: newFailures,
            isRetrying: true,
            retryAt,
          };
        });

        updateQuality(null, state.consecutiveFailures + 1);
      }
    };

    healthIntervalRef.current = setInterval(ping, HEALTH_CHECK_INTERVAL);
    ping();

    return () => {
      if (healthIntervalRef.current) clearInterval(healthIntervalRef.current);
    };
  }, [API_ORIGIN, updateQuality, state.consecutiveFailures]);

  // ── Browser online/offline events ─────────────────────────────────────────
  useEffect(() => {
    const handleOnline = () => {
      wasConnectedRef.current = true;
    };

    const handleOffline = () => {
      if (!disconnectStartRef.current) {
        disconnectStartRef.current = Date.now();
        historyRef.current = [
          { type: 'disconnect', timestamp: new Date().toISOString() },
          ...historyRef.current,
        ];
        saveHistory(historyRef.current);
      }

      setState(prev => ({
        ...prev,
        status: 'disconnected',
        quality: 'offline',
        latency: null,
        isRetrying: false,
      }));
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // ── Socket.io integration ─────────────────────────────────────────────────
  useEffect(() => {
    let socket = getSocket();
    let subscribed = false;

    const tryConnect = () => {
      if (subscribed) return;
      subscribed = true;

      if (!socket.connected) {
        socket.connect();
      }

      socket.on('connect', () => {
        if (wasConnectedRef.current && disconnectStartRef.current) {
          historyRef.current = [
            {
              type: 'reconnect',
              timestamp: new Date().toISOString(),
              duration: Date.now() - disconnectStartRef.current,
            },
            ...historyRef.current,
          ];
          saveHistory(historyRef.current);
          disconnectStartRef.current = null;
        }
        wasConnectedRef.current = true;
      });

      socket.on('disconnect', () => {
        if (!disconnectStartRef.current) {
          disconnectStartRef.current = Date.now();
        }
      });
    };

    tryConnect();

    return () => {
      subscribed = false;
      socket.off('connect');
      socket.off('disconnect');
    };
  }, []);

  // ── Toast notifications ───────────────────────────────────────────────────
  useEffect(() => {
    if (state.status === 'disconnected' && wasConnectedRef.current) {
      toast.error('Connection Lost', {
        description: 'Auto-reconnecting... Check your internet connection.',
        duration: 5000,
        icon: <WifiOff className="h-4 w-4" />,
      });
    }
  }, [state.status]);

  useEffect(() => {
    if (state.status === 'connected' && state.history.length > 0 && state.history[0]?.type === 'disconnect') {
      const lastEvent = state.history[0];
      const duration = lastEvent.duration
        ? `${Math.round(lastEvent.duration / 1000)}s`
        : null;

      toast.success('Reconnected', {
        description: duration ? `Back online after ${duration}` : 'Connection restored',
        duration: 3000,
        icon: <Wifi className="h-4 w-4" />,
      });
    }
  }, [state.status, state.history]);

  // ── Retry timer ──────────────────────────────────────────────────────────
  useEffect(() => {
    if (state.status === 'reconnecting' && state.retryAt) {
      const delay = state.retryAt.getTime() - Date.now();

      const timeout = setTimeout(() => {
        setState(prev => ({ ...prev, status: 'connecting' }));
        queryClient.invalidateQueries();
      }, Math.max(0, delay));

      return () => clearTimeout(timeout);
    }
  }, [state.status, state.retryAt, queryClient]);

  const clearRetryTimers = useCallback(() => {
    if (retryTimeoutRef.current) {
      clearTimeout(retryTimeoutRef.current);
      retryTimeoutRef.current = null;
    }
  }, []);

  const triggerReconnect = useCallback(() => {
    setState(prev => ({
      ...prev,
      status: 'reconnecting',
      isRetrying: true,
      consecutiveFailures: 0,
      retryAt: new Date(Date.now() + 500),
    }));
  }, []);

  const setStatus = useCallback((status: ConnectionStatus) => {
    setState(prev => {
      if (status === 'connected' && prev.status !== 'connected') {
        if (disconnectStartRef.current) {
          historyRef.current = [
            {
              type: 'reconnect',
              timestamp: new Date().toISOString(),
              duration: Date.now() - disconnectStartRef.current,
            },
            ...historyRef.current,
          ];
          saveHistory(historyRef.current);
          disconnectStartRef.current = null;
        }
        wasConnectedRef.current = true;

        return {
          ...prev,
          status: 'connected',
          quality: 'great',
          lastConnected: new Date(),
          consecutiveFailures: 0,
          isRetrying: false,
          retryAt: null,
        };
      }
      return { ...prev, status };
    });
  }, []);

  const value: ConnectionContextValue = {
    ...state,
    setStatus,
    triggerReconnect,
    retryCount: state.consecutiveFailures,
    maxRetries: MAX_RETRIES,
  };

  return (
    <ConnectionContext.Provider value={value}>
      {children}
    </ConnectionContext.Provider>
  );
}

export function useConnectionStatus() {
  const context = useContext(ConnectionContext);
  if (!context) {
    return {
      status: 'connected' as ConnectionStatus,
      quality: 'great' as ConnectionQuality,
      latency: null as number | null,
      lastConnected: null as Date | null,
      consecutiveFailures: 0,
      isRetrying: false,
      retryAt: null as Date | null,
      history: [] as ConnectionEvent[],
      setStatus: () => {},
      triggerReconnect: () => {},
      retryCount: 0,
      maxRetries: MAX_RETRIES,
    };
  }
  return context;
}

export function ConnectionIndicator() {
  const { status, quality, latency, retryCount, triggerReconnect, retryAt } = useConnectionStatus();

  const getStatusConfig = () => {
    switch (status) {
      case 'connected': {
        if (quality === 'great') {
          return {
            icon: Wifi,
            label: latency !== null ? `${latency}ms` : 'Live',
            color: 'text-emerald-500 bg-emerald-500/10 border-emerald-500/20',
            animate: false,
            dot: 'bg-emerald-500',
          };
        }
        if (quality === 'unstable') {
          return {
            icon: Activity,
            label: latency !== null ? `${latency}ms` : 'Unstable',
            color: 'text-amber-500 bg-amber-500/10 border-amber-500/20',
            animate: true,
            dot: 'bg-amber-500',
          };
        }
        return {
          icon: Activity,
          label: latency !== null ? `${latency}ms` : 'Live',
          color: 'text-amber-500/80 bg-amber-500/5 border-amber-500/15',
          animate: false,
          dot: 'bg-amber-400',
        };
      }
      case 'connecting':
        return {
          icon: RefreshCw,
          label: 'Connecting',
          color: 'text-amber-500 bg-amber-500/10 border-amber-500/20',
          animate: true,
          dot: 'bg-amber-500',
        };
      case 'reconnecting':
        return {
          icon: RefreshCw,
          label: retryAt ? `Retry in ${Math.max(0, Math.ceil((retryAt.getTime() - Date.now()) / 1000))}s` : 'Reconnecting',
          color: 'text-amber-500 bg-amber-500/10 border-amber-500/20',
          animate: true,
          dot: 'bg-amber-500',
        };
      case 'disconnected':
        return {
          icon: WifiOff,
          label: 'Offline',
          color: 'text-destructive bg-destructive/10 border-destructive/20',
          animate: false,
          dot: 'bg-destructive',
        };
    }
  };

  const config = getStatusConfig();
  const Icon = config.icon;

  return (
    <div className="flex items-center gap-2">
      <div
        className={`
          flex items-center gap-2 px-3 py-1.5 rounded-full border text-[10px] font-black uppercase tracking-wider
          ${config.color}
          ${config.animate ? 'animate-pulse' : ''}
        `}
      >
        <span className={`flex h-1.5 w-1.5 rounded-full ${config.dot} ${config.animate ? 'animate-ping' : ''}`} />
        <Icon className={`h-3 w-3 ${config.animate ? 'animate-spin' : ''}`} />
        <span className="whitespace-nowrap">{config.label}</span>
      </div>

      {status === 'disconnected' && (
        <button
          onClick={triggerReconnect}
          className="flex items-center gap-1 px-2 py-1 rounded-full border border-border bg-card text-[10px] font-black uppercase tracking-wider text-muted-foreground hover:text-foreground hover:border-primary/50 transition-colors"
        >
          <RefreshCw className="h-3 w-3" />
          Retry
        </button>
      )}
    </div>
  );
}

export function ConnectionBanner() {
  const { status, retryCount, maxRetries, triggerReconnect, retryAt, quality } = useConnectionStatus();

  if (status === 'connected' && quality !== 'unstable') return null;

  if (status === 'connected' && quality === 'unstable') {
    return (
      <div className="fixed top-0 left-0 right-0 z-50 flex items-center justify-center gap-3 px-4 py-1.5 text-xs font-medium bg-amber-500/10 text-amber-600 border-b border-amber-500/20">
        <Activity className="h-3.5 w-3.5" />
        <span>Connection quality is degraded — response times may be slower than usual</span>
      </div>
    );
  }

  const retrySeconds = retryAt ? Math.max(0, Math.ceil((retryAt.getTime() - Date.now()) / 1000)) : 0;

  return (
    <div
      className={`
        fixed top-0 left-0 right-0 z-50 flex items-center justify-center gap-3 px-4 py-2 text-sm font-medium
        transition-all duration-300
        ${status === 'disconnected' ? 'bg-destructive text-destructive-foreground' : 'bg-amber-500 text-amber-foreground'}
      `}
    >
      {status === 'disconnected' ? (
        <>
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>Connection lost. Attempt {retryCount}/{maxRetries}.</span>
          <button
            onClick={triggerReconnect}
            className="underline underline-offset-2 hover:opacity-80"
          >
            Retry now
          </button>
        </>
      ) : status === 'reconnecting' ? (
        <>
          <RefreshCw className="h-4 w-4 animate-spin shrink-0" />
          <span>Reconnecting to server{retrySeconds > 0 ? ` in ${retrySeconds}s` : '...'}</span>

          {retrySeconds > 0 && (
            <div className="hidden sm:block w-24 h-1.5 bg-amber-400/30 rounded-full overflow-hidden">
              <div
                className="h-full bg-amber-400 rounded-full transition-all duration-1000"
                style={{ width: `${retrySeconds > 30 ? 100 : (retrySeconds / 30) * 100}%` }}
              />
            </div>
          )}
        </>
      ) : (
        <>
          <RefreshCw className="h-4 w-4 animate-spin shrink-0" />
          <span>Checking connection...</span>
        </>
      )}
    </div>
  );
}
