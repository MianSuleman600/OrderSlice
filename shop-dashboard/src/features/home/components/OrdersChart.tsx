// src/features/dashboard/components/OrdersChart.tsx
'use client';

import { useMemo } from 'react';
import ChartCard, { ChartDataPoint } from './ChartCard';
import { TrendIndicator } from '@/src/components/Sparkline';

interface OrdersChartProps {
  data: ChartDataPoint[];
  value?: string | number;
  trend?: {
    current: number;
    previous: number;
  };
  currentFilter?: string;
  onFilterChange?: (filter: string) => void;
}

export default function OrdersChart({
  data,
  value = '11,000',
  trend,
  currentFilter = 'This Week',
  onFilterChange,
}: OrdersChartProps) {
  const maxValue = useMemo(() => Math.max(...data.map(d => d.value), 1), [data]);

  return (
    <ChartCard
      title="Total Orders"
      value={value}
      data={data}
      filterType="dropdown"
      filterOptions={['Today', 'This Week', 'This Month', 'This Year', 'All Time']}
      currentFilter={currentFilter}
      onFilterChange={onFilterChange || (() => {})}
      yDomain={[0, maxValue * 1.2]}
      lineColor="var(--color-primary)"
      gradientId="orders"
      trend={trend ? (
        <TrendIndicator
          value={trend.current}
          previousValue={trend.previous}
        />
      ) : undefined}
    />
  );
}
