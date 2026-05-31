'use client';

import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export default function AppPhoneShell({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className="mx-auto w-full max-w-[430px]">
      <div className="rounded-[2rem] border border-black/5 bg-white p-2 shadow-[0_30px_80px_rgba(17,24,39,0.16)]">
        <div
          className={cn(
            'min-h-[calc(100vh-3rem)] overflow-hidden rounded-[1.6rem] bg-background',
            'sm:min-h-[860px]',
            className
          )}
        >
          {children}
        </div>
      </div>
    </div>
  );
}
