'use client';

import { createContext, useContext, useEffect, useMemo, useSyncExternalStore } from 'react';
import { MotionConfig } from 'framer-motion';
import {
  type DataSaverMode,
  getBrowserSaveDataSignal,
  getDataSaverMode,
  isDataSaverActive,
  setDataSaverMode,
  subscribeDataSaver,
} from '@/src/lib/dataSaver';

interface DataSaverContextValue {
  mode: DataSaverMode;
  active: boolean;
  browserSuggested: boolean;
  setMode: (mode: DataSaverMode) => void;
}

const DataSaverContext = createContext<DataSaverContextValue>({
  mode: 'auto',
  active: false,
  browserSuggested: false,
  setMode: () => {},
});

const getServerMode = (): DataSaverMode => 'auto';
const getServerBool = (): boolean => false;

export function DataSaverProvider({ children }: { children: React.ReactNode }) {
  const mode = useSyncExternalStore(subscribeDataSaver, getDataSaverMode, getServerMode);
  const active = useSyncExternalStore(subscribeDataSaver, isDataSaverActive, getServerBool);
  const browserSuggested = useSyncExternalStore(
    subscribeDataSaver,
    getBrowserSaveDataSignal,
    getServerBool,
  );

  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.documentElement.dataset.dataSaver = active ? 'true' : 'false';
  }, [active]);

  const value = useMemo<DataSaverContextValue>(
    () => ({
      mode,
      active,
      browserSuggested,
      setMode: setDataSaverMode,
    }),
    [mode, active, browserSuggested],
  );

  return (
    <DataSaverContext.Provider value={value}>
      <MotionConfig reducedMotion={active ? 'always' : 'user'}>
        {children}
      </MotionConfig>
    </DataSaverContext.Provider>
  );
}

export function useDataSaver() {
  return useContext(DataSaverContext);
}
