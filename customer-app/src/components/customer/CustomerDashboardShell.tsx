'use client';

import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

type CustomerDashboardShellProps = {
  children: ReactNode;
  hero?: ReactNode;
  header?: ReactNode;
  stickyHeader?: boolean;
  contentClassName?: string;
  shellClassName?: string;
};

export default function CustomerDashboardShell({
  children,
  hero,
  header,
  stickyHeader = false,
  contentClassName,
  shellClassName,
}: CustomerDashboardShellProps) {
  return (
    <div className={cn('min-h-screen bg-background', shellClassName)}>
      <div className="mx-auto w-full max-w-6xl px-4 pb-28 pt-4 sm:px-6 sm:pt-5 lg:px-6 lg:pb-10">
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_280px] xl:grid-cols-[minmax(0,1fr)_300px]">
          <div className="min-w-0 space-y-5">
            {header ? (
              <div
                className={cn(
                  'rounded-[24px] border border-border/50 bg-card/95 p-4 shadow-[0_16px_40px_rgba(15,23,42,0.05)] backdrop-blur sm:p-4.5',
                  stickyHeader && 'sticky top-20 z-30'
                )}
              >
                {header}
              </div>
            ) : null}

            <div className={cn('space-y-5', contentClassName)}>{children}</div>
          </div>

          <aside className="hidden lg:block">
            <div className="sticky top-24">
              <div className="rounded-[24px] border border-border/50 bg-card p-5 shadow-[0_16px_40px_rgba(15,23,42,0.06)]">
                {hero}
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
