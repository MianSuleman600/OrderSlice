// src/components/ui/SummaryCard.tsx
import { ReactNode, useMemo } from 'react';
import { cn } from '@/lib/utils';
import { Sparkline, TrendIndicator } from '@/src/components/Sparkline';

interface SummaryCardProps {
  title: string;
  value: string | number;
  icon?: ReactNode;
  className?: string;
  trend?: {
    current: number;
    previous: number;
  };
  sparkline?: number[];
  color?: 'default' | 'emerald' | 'amber' | 'red' | 'blue';
}

export default function SummaryCard({
  title,
  value,
  icon,
  trend,
  sparkline,
  color = 'default',
  className,
}: SummaryCardProps) {
  const valueColor = useMemo(() => ({
    default: 'text-foreground',
    emerald: 'text-emerald-500',
    amber:   'text-amber-500',
    red:     'text-red-500',
    blue:    'text-blue-500',
  }[color]), [color]);

  const iconStyle = useMemo(() => ({
    default: 'bg-primary/10 text-primary',
    emerald: 'bg-emerald-500/10 text-emerald-600',
    amber:   'bg-amber-500/10 text-amber-600',
    red:     'bg-red-500/10 text-red-600',
    blue:    'bg-blue-500/10 text-blue-600',
  }[color]), [color]);

  return (
    <article
      className={cn(
        'group rounded-2xl border border-border bg-card p-5 transition-all hover:shadow-md select-none',
        className,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 space-y-1 min-w-0">
          <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground truncate">
            {title}
          </p>
          <div className="flex items-end gap-2 flex-wrap">
            <h2 className={cn('text-2xl font-bold tracking-tight tabular-nums', valueColor)}>
              {value}
            </h2>
            {trend && (
              <TrendIndicator
                value={trend.current}
                previousValue={trend.previous}
                className="mb-0.5"
              />
            )}
          </div>
        </div>

        {icon && (
          <div
            className={cn(
              'shrink-0 rounded-xl p-2.5 transition-transform group-hover:scale-105',
              iconStyle,
            )}
          >
            <div className="*:h-5 *:w-5">{icon}</div>
          </div>
        )}
      </div>

      {sparkline && sparkline.length > 1 && (
        <div className="mt-3 h-10 w-full">
          <Sparkline
            data={sparkline}
            height={36}
            strokeWidth={2}
            showDot={false}
            showArea
            className="w-full"
          />
        </div>
      )}
    </article>
  );
}
