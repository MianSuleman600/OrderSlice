'use client';

import { useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell,
} from 'recharts';

interface PeakHour {
  day: string;
  hour: number;
  count: number;
}

interface PeakHoursHeatmapProps {
  data: PeakHour[];
}

const DAY_ORDER = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const TIME_SLOTS = [
  { label: 'Morning', emoji: '🌅', start: 6,  end: 11 },
  { label: 'Lunch',   emoji: '☀️', start: 12, end: 14 },
  { label: 'Evening', emoji: '🌆', start: 15, end: 20 },
  { label: 'Night',   emoji: '🌙', start: 21, end: 5  },
];

function getSlot(hour: number) {
  for (const slot of TIME_SLOTS) {
    if (slot.start <= slot.end) {
      if (hour >= slot.start && hour <= slot.end) return slot.label;
    } else {
      if (hour >= slot.start || hour <= slot.end) return slot.label;
    }
  }
  return 'Night';
}

function CustomTooltip({ active, payload, label }: {
  active?: boolean;
  payload?: Array<{ value: number }>;
  label?: string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-border bg-background/95 px-3 py-2 shadow-sm backdrop-blur-sm">
      <p className="text-[10px] font-medium uppercase text-muted-foreground mb-0.5">{label}</p>
      <p className="text-sm font-bold text-foreground">{payload[0].value} orders</p>
    </div>
  );
}

export default function PeakHoursHeatmap({ data }: PeakHoursHeatmapProps) {
  const { byDay, bySlot, busiestDay, busiestSlot } = useMemo(() => {
    const dayMap: Record<string, number> = {};
    const slotMap: Record<string, number> = {};

    for (const d of data) {
      dayMap[d.day] = (dayMap[d.day] ?? 0) + d.count;
      const slot = getSlot(d.hour);
      slotMap[slot] = (slotMap[slot] ?? 0) + d.count;
    }

    const byDay = DAY_ORDER.map((day) => ({ name: day, orders: dayMap[day] ?? 0 }));

    const bySlot = TIME_SLOTS.map((slot) => ({
      name: slot.label,
      emoji: slot.emoji,
      orders: slotMap[slot.label] ?? 0,
    }));

    const busiestDay = byDay.reduce((best, d) => (d.orders > best.orders ? d : best), byDay[0]);
    const busiestSlot = bySlot.reduce((best, s) => (s.orders > best.orders ? s : best), bySlot[0]);

    return { byDay, bySlot, busiestDay, busiestSlot };
  }, [data]);

  const maxDay  = Math.max(...byDay.map((d) => d.orders), 1);
  const maxSlot = Math.max(...bySlot.map((s) => s.orders), 1);
  const hasData = data.length > 0 && maxDay > 1;

  return (
    <Card className="min-w-0 border-border/50 bg-background">
      <CardHeader className="pb-3 pt-6 px-6">
        <CardTitle className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground/70">
          Peak Hours
        </CardTitle>
        <p className="text-xs text-muted-foreground">When you get the most orders — last 30 days</p>
      </CardHeader>

      <CardContent className="px-6 pb-5 space-y-5">
        {/* Busiest time callout */}
        {hasData && (
          <div className="flex items-center gap-3 rounded-xl border border-border/50 bg-muted/40 px-4 py-3">
            <span className="text-2xl">{busiestSlot.emoji}</span>
            <div>
              <p className="text-xs font-semibold text-foreground">
                Busiest: {busiestDay.name} {busiestSlot.name}
              </p>
              <p className="text-[11px] text-muted-foreground">
                Most orders come in on {busiestDay.name}s during the {busiestSlot.name.toLowerCase()}
              </p>
            </div>
          </div>
        )}

        {/* Orders by day */}
        <div>
          <p className="mb-2 text-[11px] font-medium uppercase tracking-wider text-muted-foreground/60">
            By Day of Week
          </p>
          {hasData ? (
            <div className="h-32">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={byDay} margin={{ top: 2, right: 4, left: -28, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke="var(--color-border)" strokeDasharray="3 3" opacity={0.5} />
                  <XAxis
                    dataKey="name"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: 'var(--color-muted-foreground)', fontSize: 10 }}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: 'var(--color-muted-foreground)', fontSize: 9 }}
                    allowDecimals={false}
                  />
                  <Tooltip content={<CustomTooltip />} cursor={{ fill: 'var(--color-muted)', opacity: 0.5 }} />
                  <Bar dataKey="orders" radius={[4, 4, 0, 0]} barSize={24}>
                    {byDay.map((entry) => (
                      <Cell
                        key={entry.name}
                        fill={
                          entry.name === busiestDay.name
                            ? 'var(--color-primary)'
                            : 'color-mix(in srgb, var(--color-primary) 35%, var(--color-muted))'
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="flex h-32 items-center justify-center">
              <p className="text-xs text-muted-foreground">No data yet</p>
            </div>
          )}
        </div>

        {/* Orders by time slot */}
        <div>
          <p className="mb-2 text-[11px] font-medium uppercase tracking-wider text-muted-foreground/60">
            By Time of Day
          </p>
          <div className="grid grid-cols-4 gap-2">
            {bySlot.map((slot) => {
              const pct = maxSlot > 0 ? slot.orders / maxSlot : 0;
              const isBusiest = slot.name === busiestSlot.name;
              return (
                <div
                  key={slot.name}
                  className={`rounded-xl border p-3 text-center transition-colors ${
                    isBusiest
                      ? 'border-primary/40 bg-primary/8'
                      : 'border-border/50 bg-muted/20'
                  }`}
                >
                  <div className="text-xl mb-1">{slot.emoji}</div>
                  <div className="text-[10px] font-medium text-muted-foreground mb-1">{slot.name}</div>
                  {/* Mini bar */}
                  <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden mb-1">
                    <div
                      className="h-full rounded-full transition-all duration-700"
                      style={{
                        width: `${Math.round(pct * 100)}%`,
                        backgroundColor: 'var(--color-primary)',
                        opacity: isBusiest ? 1 : 0.45,
                      }}
                    />
                  </div>
                  <div className="text-xs font-bold tabular-nums text-foreground">{slot.orders}</div>
                  {isBusiest && (
                    <div className="mt-0.5 text-[9px] font-semibold text-primary uppercase tracking-wide">
                      Busiest
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
