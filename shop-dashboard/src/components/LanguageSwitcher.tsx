'use client';

import { useLanguage } from '@/src/lib/i18n/LanguageContext';
import { Globe } from 'lucide-react';
import { cn } from '@/lib/utils';

export default function LanguageSwitcher({ className }: { className?: string }) {
  const { locale, setLocale } = useLanguage();

  return (
    <button
      type="button"
      onClick={() => setLocale(locale === 'en' ? 'ur' : 'en')}
      className={cn(
        'inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold',
        'border border-neutral-200 dark:border-neutral-700',
        'bg-white dark:bg-neutral-800',
        'text-neutral-600 dark:text-neutral-300',
        'hover:bg-neutral-50 dark:hover:bg-neutral-700',
        'transition-colors duration-150',
        className,
      )}
      aria-label={locale === 'en' ? 'Switch to Urdu' : 'انگریزی میں تبدیل کریں'}
    >
      <Globe size={14} className="shrink-0" />
      <span className="font-medium">{locale === 'en' ? 'اردو' : 'English'}</span>
    </button>
  );
}
