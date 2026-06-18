// src/features/dashboard/components/ChartCard.tsx
'use client';

import { useEffect, useRef, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { ChevronDown, Filter } from 'lucide-react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { cn } from '@/lib/utils';

export interface ChartDataPoint {
  name: string;
  value: number;
}

interface ChartCardProps {
  title: string;
  value?: string | number;
  data: ChartDataPoint[];
  filterType?: 'button' | 'dropdown';
  filterOptions?: string[];
  currentFilter?: string;
  onFilterChange?: (filter: string) => void;
  onFilterClick?: () => void;
  yDomain?: [number, number | 'auto' | 'dataMin' | 'dataMax'];
  lineColor?: string;
  gradientId: string;
  className?: string;
  trend?: React.ReactNode;
}

export default function ChartCard({
  title,
  value,
  data,
  filterType = 'button',
  filterOptions = [],
  currentFilter,
  onFilterChange,
  onFilterClick,
  yDomain = [0, 'auto'],
  lineColor = 'var(--color-primary)',
  gradientId,
  className,
  trend,
}: ChartCardProps) {
  const [isMounted, setIsMounted] = useState(false);
  const [chartSize, setChartSize] = useState({ width: 0, height: 0 });
  const chartContainerRef = useRef<HTMLDivElement | null>(null);
  const filterTriggerId = `chart-filter-trigger-${gradientId.replace(/[^a-zA-Z0-9_-]/g, '-')}`;

  useEffect(() => {
    setIsMounted(true);
  }, []);

  useEffect(() => {
    if (!isMounted || !chartContainerRef.current) return;

    const element = chartContainerRef.current;
    const updateSize = () => {
      const { width, height } = element.getBoundingClientRect();
      const nextWidth = Math.max(0, Math.floor(width));
      const nextHeight = Math.max(0, Math.floor(height));

      setChartSize((prev) =>
        prev.width === nextWidth && prev.height === nextHeight
          ? prev
          : { width: nextWidth, height: nextHeight }
      );
    };

    updateSize();

    if (typeof ResizeObserver === 'undefined') {
      return;
    }

    const observer = new ResizeObserver(() => {
      updateSize();
    });

    observer.observe(element);
    return () => observer.disconnect();
  }, [isMounted]);

  const renderFilter = () => {
    const commonClass = 'h-8 border-border/40 bg-background/50 text-[11px] font-medium transition-all hover:bg-muted';

    if (filterType === 'button') {
      return (
        <Button variant="outline" size="sm" className={cn('gap-2', commonClass)} onClick={onFilterClick}>
          <Filter className="h-3 w-3" />
          Filter
        </Button>
      );
    }

    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild id={filterTriggerId}>
          <Button variant="outline" size="sm" className={cn('gap-2 outline-none', commonClass)}>
            {currentFilter || 'Select Period'}
            <ChevronDown className="h-3 w-3 opacity-50" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" aria-labelledby={filterTriggerId} className="min-w-40">
          {filterOptions.map((option) => (
            <DropdownMenuItem
              key={option}
              onClick={() => onFilterChange?.(option)}
              className="text-xs cursor-pointer"
            >
              {option}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    );
  };

  const canRenderChart = isMounted && chartSize.width > 0 && chartSize.height > 0;

  return (
    <Card className={cn('min-w-0 border-border/50 bg-background transition-all duration-300', className)}>
<CardHeader className="flex flex-row items-center justify-between space-y-0 pb-0 pt-6 px-6">
        <div className="space-y-1">
          <CardTitle className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground/70">
            {title}
          </CardTitle>
          <div className="flex items-center gap-2">
            {value && (
              <p className="text-2xl font-semibold tracking-tight text-foreground tabular-nums">
                {value}
              </p>
            )}
            {trend}
          </div>
        </div>
        {renderFilter()}
      </CardHeader>

      <CardContent className="min-w-0 p-0 pt-3">
        <div ref={chartContainerRef} className="h-64 min-h-[16rem] w-full min-w-0 overflow-hidden">
          {!canRenderChart ? (
            <div className="h-full w-full" />
          ) : (
            <AreaChart width={chartSize.width} height={chartSize.height} data={data} margin={{ top: 4, right: 0, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={lineColor} stopOpacity={0.15} />
                  <stop offset="95%" stopColor={lineColor} stopOpacity={0} />
                </linearGradient>
              </defs>

              <CartesianGrid vertical={false} stroke="var(--color-border)" strokeDasharray="3 3" opacity={0.5} />

              <XAxis
                dataKey="name"
                axisLine={false}
                tickLine={false}
                tick={{ fill: 'var(--color-muted-foreground)', fontSize: 10 }}
                tickMargin={10}
                padding={{ left: 20, right: 20 }}
              />

              <YAxis hide domain={yDomain} />

              <Tooltip
                cursor={{ stroke: lineColor, strokeWidth: 1 }}
                content={({ active, payload, label }) => {
                  if (active && payload?.length) {
                    return (
                      <div className="rounded-lg border border-border bg-background/95 p-2.5 shadow-sm backdrop-blur-sm">
                        <p className="text-[10px] font-medium uppercase text-muted-foreground mb-1">{label}</p>
                        <div className="flex items-center gap-2">
                          <div className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: lineColor }} />
                          <p className="text-sm font-semibold">{payload[0].value?.toLocaleString()}</p>
                        </div>
                      </div>
                    );
                  }
                  return null;
                }}
              />

              <Area
                type="monotone"
                dataKey="value"
                stroke={lineColor}
                strokeWidth={2}
                fill={`url(#${gradientId})`}
                animationDuration={1000}
                activeDot={{
                  r: 4,
                  fill: lineColor,
                  stroke: 'white',
                  strokeWidth: 2,
                }}
              />
            </AreaChart>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
