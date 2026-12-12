'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import type { ReactNode } from 'react';
import { UiIcon } from '@/src/components/icons/UiIcon';

export default function MobilePageHeader({
  title,
  backHref,
  right,
}: {
  title: string;
  backHref?: string;
  right?: ReactNode;
}) {
  const router = useRouter();

  const backButton = (
    <motion.span
      whileTap={{ scale: 0.9 }}
      className="flex h-[45px] w-[45px] shrink-0 items-center justify-center rounded-full bg-muted text-foreground"
    >
      <UiIcon name="back" className="h-5 w-5" />
    </motion.span>
  );

  return (
    <header className="sticky top-0 z-30 bg-background/95 backdrop-blur-md lg:hidden">
      <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-5 pt-4 pb-2.5">
        <div className="flex items-center gap-3.5 min-w-0">
          {backHref ? (
            <Link href={backHref} aria-label="Go back">
              {backButton}
            </Link>
          ) : (
            <button type="button" onClick={() => router.back()} aria-label="Go back">
              {backButton}
            </button>
          )}
          <h1 className="font-display text-[18px] font-bold text-foreground truncate">
            {title}
          </h1>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <Link href="/?q=" aria-label="Search restaurants or dishes" className="grid size-11 place-items-center rounded-full text-muted-foreground hover:bg-muted">
            <UiIcon name="search" className="h-5 w-5" />
          </Link>
          {right}
        </div>
      </div>
    </header>
  );
}
