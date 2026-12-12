'use client';

import { createContext, useContext, useEffect, type ReactNode } from 'react';
import { t as translateFn, type Locale } from './translations';

type LanguageContextType = {
  locale: Locale;
  t: (key: string) => string;
};

const LanguageContext = createContext<LanguageContextType | null>(null);

const englishLanguage: LanguageContextType = {
  locale: 'en',
  t: (key: string) => translateFn(key, 'en'),
};

export function LanguageProvider({ children }: { children: ReactNode }) {
  useEffect(() => {
    document.documentElement.lang = 'en';
    document.documentElement.dir = 'ltr';
  }, []);

  return (
    <LanguageContext.Provider value={englishLanguage}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLanguage must be used within LanguageProvider');
  return ctx;
}
