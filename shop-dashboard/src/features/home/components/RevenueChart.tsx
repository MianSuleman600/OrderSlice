// src/features/dashboard/components/RevenueChart.tsx
'use client';

import ChartCard, { ChartDataPoint } from './ChartCard';
import { TrendIndicator } from '@/src/components/Sparkline';

interface RevenueChartProps {
  data: ChartDataPoint[];
  value?: string | number;
  trend?: {
    current: number;
    previous: number;
  };
  currentFilter?: string;
  onFilterChange?: (filter: string) => void;
}

export default function RevenueChart({
  data,
  value = '$130,800',
  trend,
  currentFilter = 'This Week',
  onFilterChange,
}: RevenueChartProps) {
  const filterOptions = ['Today', 'This Week', 'This Month', 'This Year', 'Custom'];

  const maxValue = Math.max(...data.map(d => d.value), 1);

  return (
    <ChartCard
      title="Total Revenue"
      value={value}
      data={data}
      filterType="dropdown"  
      filterOptions={filterOptions}
      currentFilter={currentFilter}
      onFilterChange={onFilterChange || (() => {})}
      yDomain={[0, maxValue * 1.2]}
      lineColor="var(--color-primary)"
      gradientId="revenue"
      trend={trend ? (
        <TrendIndicator
          value={trend.current}
          previousValue={trend.previous}
        />
      ) : undefined}
    />
  );
}
