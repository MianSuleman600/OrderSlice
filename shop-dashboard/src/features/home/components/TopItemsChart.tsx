'use client';

import { useMemo } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from 'recharts';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

interface TopItem {
  name: string;
  quantity: number;
  revenue: number;
}

interface TopItemsChartProps {
  data: TopItem[];
}

export default function TopItemsChart({ data }: TopItemsChartProps) {
  const sorted = useMemo(() => {
    return [...data].sort((a, b) => b.quantity - a.quantity).slice(0, 8);
  }, [data]);

  return (
    <Card className="min-w-0 border-border/50 bg-background">
      <CardHeader className="pb-2 pt-6 px-6">
        <CardTitle className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground/70">
          Top Items
        </CardTitle>
        <p className="text-xs text-muted-foreground">Most ordered items this period</p>
      </CardHeader>
      <CardContent className="px-2 pb-4">
        <div className="h-72 w-full">
          {sorted.length === 0 ? (
            <div className="flex h-full items-center justify-center">
              <p className="text-xs text-muted-foreground">No data yet</p>
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={sorted} layout="vertical" margin={{ top: 4, right: 16, left: 16, bottom: 4 }}>
                <CartesianGrid horizontal={false} stroke="hsl(var(--border))" strokeDasharray="3 3" opacity={0.4} />
                <XAxis type="number" hide />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={140}
                  tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip
                  cursor={{ fill: 'hsl(var(--muted))' }}
                  content={({ active, payload, label }) => {
                    if (active && payload?.length) {
                      const item = payload[0].payload as TopItem;
                      return (
                        <div className="rounded-lg border border-border bg-background/95 p-2.5 shadow-sm backdrop-blur-sm">
                          <p className="text-[10px] font-medium uppercase text-muted-foreground mb-1">{label}</p>
                          <p className="text-sm font-semibold">{item.quantity} ordered</p>
                          <p className="text-xs text-muted-foreground">Rs. {item.revenue.toLocaleString()}</p>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                <Bar
                  dataKey="quantity"
                  fill="hsl(var(--primary))"
                  radius={[0, 6, 6, 0]}
                  barSize={20}
                />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
