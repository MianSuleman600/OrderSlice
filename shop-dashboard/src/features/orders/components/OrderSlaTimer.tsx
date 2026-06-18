'use client';

import { useState, useEffect } from 'react';
import { cn } from '@/lib/utils';

interface OrderSlaTimerProps {
  createdAt?: string;
  date?: string;
  time?: string;
  status: string;
  className?: string;
}

function getElapsedMinutes(createdAt?: string, date?: string, time?: string): number {
  const ts = createdAt || `${date ?? ''} ${time ?? ''}`.trim();
  if (!ts) return 0;
  const created = new Date(ts);
  if (isNaN(created.getTime())) return 0;
  return Math.floor((Date.now() - created.getTime()) / 60_000);
}

const ACTIVE_STATUSES = new Set(['new', 'accepted', 'preparing']);

export function OrderSlaTimer({ createdAt, date, time, status, className }: OrderSlaTimerProps) {
  const [elapsedMin, setElapsedMin] = useState(() => getElapsedMinutes(createdAt, date, time));

  useEffect(() => {
    setElapsedMin(getElapsedMinutes(createdAt, date, time));
    const id = setInterval(() => {
      setElapsedMin(getElapsedMinutes(createdAt, date, time));
    }, 60_000);
    return () => clearInterval(id);
  }, [createdAt, date, time]);

  if (!ACTIVE_STATUSES.has(status)) return null;

  const label = elapsedMin < 1 ? 'Just now' : `${elapsedMin}m`;

  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider',
        elapsedMin < 10
          ? 'bg-emerald-100 text-emerald-700'
          : elapsedMin < 20
          ? 'bg-amber-100 text-amber-700'
          : 'bg-red-100 text-red-700 animate-pulse',
        className,
      )}
    >
      {label}
    </span>
  );
}
