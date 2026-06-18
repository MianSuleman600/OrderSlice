'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useTransition } from 'react';
import { Languages } from 'lucide-react';

const ONE_YEAR = 60 * 60 * 24 * 365;

export default function LanguageSwitcher() {
  const locale = useLocale();
  const t = useTranslations('language');
  const [isPending, startTransition] = useTransition();
  const isUrdu = locale === 'ur';

  function handleSwitch() {
    const next = isUrdu ? 'en' : 'ur';
    document.cookie = `NEXT_LOCALE=${next}; path=/; max-age=${ONE_YEAR}; samesite=lax`;
    startTransition(() => {
      window.location.reload();
    });
  }

  return (
    <button
      type="button"
      onClick={handleSwitch}
      disabled={isPending}
      aria-label={isUrdu ? t('ariaLabelToEnglish') : t('ariaLabelToUrdu')}
      className="flex h-8 items-center gap-1.5 rounded-full border border-border/60 bg-card px-3 text-[12px] font-semibold text-foreground transition hover:bg-muted disabled:opacity-50"
    >
      <Languages className="h-3.5 w-3.5 text-muted-foreground" />
      <span>{isUrdu ? t('switchToEnglish') : t('switchToUrdu')}</span>
    </button>
  );
}
