import { ElementType } from 'react';
import { cn } from '@/lib/utils';

type MetricCardProps = {
  label: string;
  value: string;
  helper: string;
  icon: ElementType;
  accent?: 'primary' | 'muted';
};

export default function MetricCard({
  label,
  value,
  helper,
  icon: Icon,
  accent = 'primary',
}: MetricCardProps) {
  return (
    <article className="rounded-2xl border border-border bg-card p-5 shadow-sm transition-all hover:shadow-md">
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-1">
          <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">{label}</p>
          <p className="text-2xl font-bold tracking-tight text-foreground">{value}</p>
          <p className="text-[11px] font-medium text-muted-foreground">{helper}</p>
        </div>
        <div
          className={cn(
            'rounded-xl p-2.5',
            accent === 'primary' ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground'
          )}
        >
          <Icon className="h-5 w-5" />
        </div>
      </div>
    </article>
  );
}
