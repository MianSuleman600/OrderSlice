// src/components/ui/SummaryCard.tsx
import { ReactNode, useMemo } from 'react';
import { Card } from '@/components/ui/card';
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
  const colorClasses = useMemo(() => {
    const colors = {
      default: 'text-foreground',
      emerald: 'text-emerald-500',
      amber: 'text-amber-500',
      red: 'text-red-500',
      blue: 'text-blue-500',
    };
    return colors[color];
  }, [color]);

  const iconBgClasses = useMemo(() => {
    const colors = {
      default: 'bg-muted/50 text-muted-foreground',
      emerald: 'bg-emerald-500/10 text-emerald-600',
      amber: 'bg-amber-500/10 text-amber-600',
      red: 'bg-red-500/10 text-red-600',
      blue: 'bg-blue-500/10 text-blue-600',
    };
    return colors[color];
  }, [color]);

  return (
    <Card 
      className={cn(
        "group relative flex flex-col justify-between overflow-hidden border-border/50 bg-background p-5 transition-all duration-300 hover:bg-muted/20 select-none", 
        className
      )}
    >
      <div className="flex items-start justify-between">
        <div className="space-y-1 flex-1">
          <p className="text-[11px] font-medium tracking-wider uppercase text-muted-foreground/80">
            {title}
          </p>
          <div className="flex items-end gap-2">
            <h2 className={cn("text-2xl font-semibold tracking-tight", colorClasses)}>
              {value}
            </h2>
            {trend && (
              <TrendIndicator
                value={trend.current}
                previousValue={trend.previous}
                className="mb-1"
              />
            )}
          </div>
        </div>

        {icon && (
          <div className={cn(
            "flex h-9 w-9 items-center justify-center rounded-lg transition-colors group-hover:scale-110",
            iconBgClasses
          )}>
            <div className="*:w-4.5 *:h-4.5">{icon}</div>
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
            showArea={true}
            className="w-full"
          />
        </div>
      )}

      {trend && sparkline && sparkline.length <= 1 && (
        <div className="mt-3 flex items-center gap-1.5 text-[10px] text-muted-foreground/60">
          <span>vs previous period</span>
        </div>
      )}
    </Card>
  );
}