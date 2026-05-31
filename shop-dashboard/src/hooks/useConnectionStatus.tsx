'use client';

import { createContext, useContext, useEffect, useState, useCallback, useRef, ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Wifi, WifiOff, RefreshCw, AlertCircle } from 'lucide-react';

export type ConnectionStatus = 'connected' | 'connecting' | 'disconnected' | 'reconnecting';

interface ConnectionState {
  status: ConnectionStatus;
  lastConnected: Date | null;
  consecutiveFailures: number;
  isRetrying: boolean;
  retryAt: Date | null;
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

interface ConnectionProviderProps {
  children: ReactNode;
}

export function ConnectionProvider({ children }: ConnectionProviderProps) {
  const queryClient = useQueryClient();
  const [state, setState] = useState<ConnectionState>({
    status: 'connecting',
    lastConnected: null,
    consecutiveFailures: 0,
    isRetrying: false,
    retryAt: null,
  });

  const retryTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reconnectIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const calculateRetryDelay = (failures: number) => {
    const delay = Math.min(
      BASE_RETRY_DELAY * Math.pow(2, failures),
      MAX_RETRY_DELAY
    );
    return delay + Math.random() * 1000;
  };

  const clearRetryTimers = useCallback(() => {
    if (retryTimeoutRef.current) {
      clearTimeout(retryTimeoutRef.current);
      retryTimeoutRef.current = null;
    }
    if (reconnectIntervalRef.current) {
      clearInterval(reconnectIntervalRef.current);
      reconnectIntervalRef.current = null;
    }
  }, []);

  const triggerReconnect = useCallback(() => {
    setState(prev => ({
      ...prev,
      status: 'reconnecting',
      isRetrying: true,
      consecutiveFailures: 0,
    }));
    queryClient.invalidateQueries();
  }, [queryClient]);

  const setStatus = useCallback((status: ConnectionStatus) => {
    setState(prev => {
      if (status === 'connected' && prev.status !== 'connected') {
        clearRetryTimers();
        return {
          ...prev,
          status: 'connected',
          lastConnected: new Date(),
          consecutiveFailures: 0,
          isRetrying: false,
          retryAt: null,
        };
      }

      if (status === 'disconnected') {
        const newFailures = prev.consecutiveFailures + 1;
        
        if (newFailures >= MAX_RETRIES) {
          clearRetryTimers();
          return {
            ...prev,
            status: 'disconnected',
            consecutiveFailures: newFailures,
            isRetrying: false,
          };
        }

        const retryDelay = calculateRetryDelay(newFailures);
        const retryAt = new Date(Date.now() + retryDelay);

        return {
          ...prev,
          status: 'reconnecting',
          consecutiveFailures: newFailures,
          isRetrying: true,
          retryAt,
        };
      }

      return { ...prev, status };
    });
  }, [clearRetryTimers]);

  useEffect(() => {
    if (state.status === 'reconnecting' && state.retryAt) {
      const delay = state.retryAt.getTime() - Date.now();
      
      if (delay > 0) {
        retryTimeoutRef.current = setTimeout(() => {
          setState(prev => ({
            ...prev,
            status: 'connecting',
          }));
          queryClient.invalidateQueries();
        }, delay);
      } else {
        setState(prev => ({
          ...prev,
          status: 'connecting',
        }));
        queryClient.invalidateQueries();
      }

      return () => {
        if (retryTimeoutRef.current) {
          clearTimeout(retryTimeoutRef.current);
        }
      };
    }
  }, [state.status, state.retryAt, queryClient]);

  useEffect(() => {
    const handleOnline = () => {
      if (state.status === 'disconnected') {
        triggerReconnect();
      }
    };

    const handleOffline = () => {
      setStatus('disconnected');
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    if (navigator.onLine && state.status === 'connecting') {
      setStatus('connected');
    } else if (!navigator.onLine) {
      setStatus('disconnected');
    }

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [state.status, setStatus, triggerReconnect]);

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
      lastConnected: null,
      consecutiveFailures: 0,
      isRetrying: false,
      retryAt: null,
      setStatus: () => {},
      triggerReconnect: () => {},
      retryCount: 0,
      maxRetries: MAX_RETRIES,
    };
  }
  return context;
}

export function ConnectionIndicator() {
  const { status, retryCount, triggerReconnect, retryAt } = useConnectionStatus();

  const getStatusConfig = () => {
    switch (status) {
      case 'connected':
        return {
          icon: Wifi,
          label: 'Live',
          color: 'text-emerald-500 bg-emerald-500/10 border-emerald-500/20',
          animate: false,
        };
      case 'connecting':
        return {
          icon: RefreshCw,
          label: 'Connecting',
          color: 'text-amber-500 bg-amber-500/10 border-amber-500/20',
          animate: true,
        };
      case 'reconnecting':
        return {
          icon: RefreshCw,
          label: retryAt ? `Retry in ${Math.max(0, Math.ceil((retryAt.getTime() - Date.now()) / 1000))}s` : 'Reconnecting',
          color: 'text-amber-500 bg-amber-500/10 border-amber-500/20',
          animate: true,
        };
      case 'disconnected':
        return {
          icon: WifiOff,
          label: 'Offline',
          color: 'text-destructive bg-destructive/10 border-destructive/20',
          animate: false,
        };
    }
  };

  const config = getStatusConfig();
  const Icon = config.icon;

  return (
    <div className="flex items-center gap-2">
      <div
        className={`
          flex items-center gap-1.5 px-2.5 py-1.5 rounded-full border text-[10px] font-black uppercase tracking-wider
          ${config.color}
          ${config.animate ? 'animate-pulse' : ''}
        `}
      >
        <Icon className={`h-3.5 w-3.5 ${config.animate ? 'animate-spin' : ''}`} />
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
  const { status, retryCount, maxRetries, triggerReconnect } = useConnectionStatus();

  if (status === 'connected') return null;

  return (
    <div
      className={`
        fixed top-0 left-0 right-0 z-50 flex items-center justify-center gap-3 px-4 py-2 text-sm font-medium
        transition-all duration-300
        ${status === 'disconnected' ? 'bg-destructive text-destructive-foreground' : 'bg-amber-500 text-amber-foreground'}
        ${status === 'reconnecting' ? 'translate-y-0' : '-translate-y-full'}
      `}
    >
      {status === 'disconnected' ? (
        <>
          <AlertCircle className="h-4 w-4" />
          <span>Connection lost. Attempt {retryCount}/{maxRetries}.</span>
          <button
            onClick={triggerReconnect}
            className="underline underline-offset-2 hover:opacity-80"
          >
            Retry now
          </button>
        </>
      ) : (
        <>
          <RefreshCw className="h-4 w-4 animate-spin" />
          <span>Reconnecting to server...</span>
        </>
      )}
    </div>
  );
}