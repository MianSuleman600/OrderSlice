'use client';

import { useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

interface PeakHour {
  day: string;
  hour: number;
  count: number;
}

interface PeakHoursHeatmapProps {
  data: PeakHour[];
}

const HOURS = Array.from({ length: 24 }, (_, i) => i);
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export default function PeakHoursHeatmap({ data }: PeakHoursHeatmapProps) {
  const grid = useMemo(() => {
    const map = new Map<string, number>();
    for (const d of data) map.set(`${d.day}-${d.hour}`, d.count);
    const max = Math.max(...data.map((d) => d.count), 1);
    return { map, max };
  }, [data]);

  const getOpacity = (count: number) => {
    if (count === 0) return 0.08;
    return 0.15 + (count / grid.max) * 0.7;
  };

  const getLabel = (hour: number) => {
    if (hour === 0) return '12a';
    if (hour < 12) return `${hour}a`;
    if (hour === 12) return '12p';
    return `${hour - 12}p`;
  };

  return (
    <Card className="min-w-0 border-border/50 bg-background">
      <CardHeader className="pb-2 pt-6 px-6">
        <CardTitle className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground/70">
          Peak Hours
        </CardTitle>
        <p className="text-xs text-muted-foreground">Order volume by hour and day</p>
      </CardHeader>
      <CardContent className="px-4 pb-5">
        <div className="overflow-x-auto">
          <div className="min-w-[600px]" role="grid" aria-label="Peak hours heatmap">
            {/* Header row (hours) */}
            <div role="row" className="flex">
              <div className="w-10 shrink-0" role="columnheader" aria-label="Day" />
              {HOURS.map((hour) => (
                <div
                  key={hour}
                  className="flex-1 text-center text-[9px] font-medium text-muted-foreground/60 leading-none pb-1.5"
                  style={{ minWidth: 0 }}
                  role="columnheader"
                  aria-label={getLabel(hour)}
                >
                  {getLabel(hour)}
                </div>
              ))}
            </div>
            {/* Day rows */}
            {DAYS.map((day) => (
              <div key={day} className="flex items-center" role="row">
                <div className="w-10 shrink-0 text-[10px] font-medium text-muted-foreground/70 text-right pr-2 leading-none" role="rowheader" aria-label={day}>
                  {day}
                </div>
                {HOURS.map((hour) => {
                  const count = grid.map.get(`${day}-${hour}`) ?? 0;
                  return (
                    <div
                      key={`${day}-${hour}`}
                      role="gridcell"
                      tabIndex={0}
                      aria-label={`${day} ${hour}:00 - ${count} orders`}
                      className="flex-1 aspect-square rounded-sm m-[1px] transition-colors focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 hover:ring-1 hover:ring-primary/40"
                      style={{
                        backgroundColor: `hsl(var(--primary) / ${getOpacity(count)})`,
                      }}
                      title={`${day} ${hour}:00 - ${count} orders`}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          (e.currentTarget as HTMLElement).focus();
                        }
                      }}
                    />
                  );
                })}
              </div>
            ))}
            {/* Legend */}
            <div className="flex items-center justify-end gap-2 mt-3">
              <span className="text-[9px] text-muted-foreground/50">Low</span>
              <div className="flex gap-[2px]">
                {[0.08, 0.3, 0.5, 0.7, 0.85].map((opacity) => (
                  <div
                    key={opacity}
                    className="h-3 w-3 rounded-sm"
                    style={{ backgroundColor: `hsl(var(--primary) / ${opacity})` }}
                  />
                ))}
              </div>
              <span className="text-[9px] text-muted-foreground/50">High</span>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
