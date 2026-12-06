'use client';

export type DataSaverMode = 'auto' | 'on' | 'off';

export const DATA_SAVER_STORAGE_KEY = 'os_data_saver';
export const DATA_SAVER_EVENT = 'os-datasaver-changed';

interface NetworkInformationLike {
  saveData?: boolean;
  effectiveType?: string;
  addEventListener?: (type: 'change', listener: () => void) => void;
  removeEventListener?: (type: 'change', listener: () => void) => void;
}

function getConnection(): NetworkInformationLike | undefined {
  if (typeof navigator === 'undefined') return undefined;
  return (navigator as Navigator & { connection?: NetworkInformationLike }).connection;
}

export function getBrowserSaveDataSignal(): boolean {
  const conn = getConnection();
  return Boolean(conn?.saveData || ['2g', 'slow-2g', '3g'].includes(conn?.effectiveType ?? ''));
}

export function getDataSaverMode(): DataSaverMode {
  if (typeof window === 'undefined') return 'auto';
  try {
    const raw = window.localStorage.getItem(DATA_SAVER_STORAGE_KEY);
    if (raw === 'on' || raw === 'off' || raw === 'auto') {
      return raw;
    }
  } catch {
    // Ignore storage access errors in private mode or restricted contexts.
  }
  return 'auto';
}

export function setDataSaverMode(mode: DataSaverMode): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(DATA_SAVER_STORAGE_KEY, mode);
  } catch {
    // Ignore storage access errors.
  }
  window.dispatchEvent(new CustomEvent(DATA_SAVER_EVENT));
}

export function isDataSaverActive(): boolean {
  if (typeof window === 'undefined') return false;
  const mode = getDataSaverMode();
  if (mode === 'on') return true;
  if (mode === 'off') return false;
  return getBrowserSaveDataSignal();
}

export function subscribeDataSaver(callback: () => void): () => void {
  if (typeof window === 'undefined') return () => {};

  const handleStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === DATA_SAVER_STORAGE_KEY) {
      callback();
    }
  };

  const conn = getConnection();
  window.addEventListener(DATA_SAVER_EVENT, callback);
  window.addEventListener('storage', handleStorage);
  conn?.addEventListener?.('change', callback);

  return () => {
    window.removeEventListener(DATA_SAVER_EVENT, callback);
    window.removeEventListener('storage', handleStorage);
    conn?.removeEventListener?.('change', callback);
  };
}
