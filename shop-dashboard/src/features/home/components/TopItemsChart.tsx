'use client';

import { useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { formatPKR } from '@/src/features/home/utils/currency';

interface TopItem {
  name: string;
  quantity: number;
  revenue: number;
}

interface TopItemsChartProps {
  data: TopItem[];
}

const RANK_COLORS = [
  'var(--color-primary)',
  'hsl(210 80% 55%)',
  'hsl(145 60% 45%)',
  'hsl(270 60% 55%)',
  'hsl(35 90% 52%)',
  'hsl(0 70% 55%)',
  'hsl(190 65% 45%)',
];

export default function TopItemsChart({ data }: TopItemsChartProps) {
  const sorted = useMemo(() => {
    return [...data].sort((a, b) => b.quantity - a.quantity).slice(0, 7);
  }, [data]);

  const maxQty = sorted[0]?.quantity || 1;
  const totalOrders = sorted.reduce((s, i) => s + i.quantity, 0);

  return (
    <Card className="min-w-0 border-border/50 bg-background">
      <CardHeader className="pb-3 pt-6 px-6">
        <CardTitle className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground/70">
          Top Items
        </CardTitle>
        <p className="text-xs text-muted-foreground">Most ordered menu items — last 30 days</p>
      </CardHeader>
      <CardContent className="px-6 pb-5">
        {sorted.length === 0 ? (
          <div className="flex h-48 items-center justify-center">
            <p className="text-xs text-muted-foreground">No data yet</p>
          </div>
        ) : (
          <ul className="space-y-3">
            {sorted.map((item, index) => {
              const pct = Math.round((item.quantity / maxQty) * 100);
              const sharePct = Math.round((item.quantity / totalOrders) * 100);
              const color = RANK_COLORS[index] ?? RANK_COLORS[RANK_COLORS.length - 1];

              return (
                <li key={item.name}>
                  <div className="flex items-center justify-between mb-1 gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white"
                        style={{ backgroundColor: color }}
                      >
                        {index + 1}
                      </span>
                      <span className="text-sm font-medium text-foreground truncate">{item.name}</span>
                    </div>
                    <div className="flex items-center gap-3 shrink-0 text-right">
                      <span className="text-sm font-bold tabular-nums text-foreground">
                        {item.quantity}
                        <span className="ml-1 text-[10px] font-normal text-muted-foreground">orders</span>
                      </span>
                      <span className="hidden sm:block text-xs text-muted-foreground tabular-nums w-20">
                        {formatPKR(item.revenue)}
                      </span>
                    </div>
                  </div>

                  {/* Bar */}
                  <div className="relative h-2 w-full rounded-full bg-muted overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-700"
                      style={{ width: `${pct}%`, backgroundColor: color }}
                    />
                  </div>

                  <div className="mt-0.5 flex items-center justify-between">
                    <span className="text-[10px] text-muted-foreground">{sharePct}% of top items</span>
                    <span className="sm:hidden text-[10px] text-muted-foreground">{formatPKR(item.revenue)}</span>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
