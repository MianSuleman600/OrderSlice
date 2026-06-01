'use client';

import { useMemo } from 'react';
import { cn } from '@/lib/utils';

interface SparklineProps {
  data: number[];
  width?: number;
  height?: number;
  color?: string;
  fillColor?: string;
  strokeWidth?: number;
  showDot?: boolean;
  showArea?: boolean;
  className?: string;
}

export function Sparkline({
  data,
  width = 100,
  height = 32,
  color = 'currentColor',
  fillColor,
  strokeWidth = 2,
  showDot = true,
  showArea = true,
  className,
}: SparklineProps) {
  const pathData = useMemo(() => {
    if (data.length === 0) return '';

    const min = Math.min(...data);
    const max = Math.max(...data);
    const range = max - min || 1;

    const points = data.map((value, index) => {
      const x = (index / (data.length - 1)) * width;
      const y = height - ((value - min) / range) * (height - strokeWidth);
      return `${x},${y}`;
    });

    return `M${points.join(' L')}`;
  }, [data, width, height, strokeWidth]);

  const areaPath = useMemo(() => {
    if (!showArea || data.length === 0) return '';
    
    const min = Math.min(...data);
    const max = Math.max(...data);
    const range = max - min || 1;

    const points = data.map((value, index) => {
      const x = (index / (data.length - 1)) * width;
      const y = height - ((value - min) / range) * (height - strokeWidth);
      return `${x},${y}`;
    });

    return `M0,${height} L${points.join(' L')} L${width},${height} Z`;
  }, [data, width, height, strokeWidth, showArea]);

  const lastValue = data[data.length - 1];
  const firstValue = data[0];
  const lastPointX = width;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;
  const lastPointY = height - ((lastValue - min) / range) * (height - strokeWidth);

  const isPositive = lastValue >= firstValue;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className={cn('overflow-visible', className)}
      preserveAspectRatio="none"
    >
      {showArea && areaPath && (
        <path
          d={areaPath}
          fill={fillColor || (isPositive ? 'rgba(34, 197, 94, 0.1)' : 'rgba(239, 68, 68, 0.1)')}
          stroke="none"
        />
      )}
      <path
        d={pathData}
        fill="none"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        className={cn(
          isPositive ? 'text-emerald-500' : 'text-red-500'
        )}
        style={{ color: isPositive ? '#22c55e' : '#ef4444' }}
      />
      {showDot && (
        <circle
          cx={lastPointX}
          cy={lastPointY}
          r={strokeWidth + 1}
          fill={isPositive ? '#22c55e' : '#ef4444'}
        />
      )}
    </svg>
  );
}

interface TrendIndicatorProps {
  value: number;
  previousValue: number;
  format?: 'percentage' | 'absolute';
  className?: string;
}

export function TrendIndicator({
  value,
  previousValue,
  format = 'percentage',
  className,
}: TrendIndicatorProps) {
  const change = useMemo(() => {
    if (previousValue === 0) return value > 0 ? 100 : 0;
    return ((value - previousValue) / previousValue) * 100;
  }, [value, previousValue]);

  const isPositive = change >= 0;
  const isNeutral = change === 0;

  const displayValue = format === 'percentage'
    ? `${isPositive ? '+' : ''}${change.toFixed(1)}%`
    : `${isPositive ? '+' : ''}${value - previousValue}`;

  return (
    <span
      className={cn(
        'inline-flex items-center gap-0.5 text-[10px] font-black uppercase tracking-wider',
        isNeutral ? 'text-muted-foreground' : isPositive ? 'text-emerald-600' : 'text-red-600',
        className
      )}
    >
      {!isNeutral && (
        <span className={cn('text-[8px]', isPositive ? '↑' : '↓')} />
      )}
      {displayValue}
    </span>
  );
}

interface MetricWithSparklineProps {
  label: string;
  value: string | number;
  data: number[];
  trend?: {
    value: number;
    previousValue: number;
  };
  color?: 'default' | 'emerald' | 'amber' | 'red' | 'blue';
  icon?: React.ReactNode;
}

export function MetricWithSparkline({
  label,
  value,
  data,
  trend,
  color = 'default',
  icon,
}: MetricWithSparklineProps) {
  const colorClasses = {
    default: 'text-foreground',
    emerald: 'text-emerald-500',
    amber: 'text-amber-500',
    red: 'text-red-500',
    blue: 'text-blue-500',
  };

  const bgClasses = {
    default: 'bg-muted/50',
    emerald: 'bg-emerald-500/10',
    amber: 'bg-amber-500/10',
    red: 'bg-red-500/10',
    blue: 'bg-blue-500/10',
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <span className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">
          {label}
        </span>
        {trend && (
          <TrendIndicator
            value={trend.value}
            previousValue={trend.previousValue}
          />
        )}
      </div>
      <div className="flex items-end gap-3">
        <span className={cn('text-2xl font-black tracking-tight', colorClasses[color])}>
          {value}
        </span>
        {data.length > 1 && (
          <div className="flex-1 min-w-0 mb-1">
            <Sparkline
              data={data}
              height={24}
              className="w-full"
            />
          </div>
        )}
      </div>
    </div>
  );
}

export function MiniTrendBadge({ value, previousValue }: { value: number; previousValue: number }) {
  const change = previousValue === 0 ? (value > 0 ? 100 : 0) : ((value - previousValue) / previousValue) * 100;
  const isPositive = change >= 0;
  
  if (change === 0) return null;

  return (
    <span
      className={cn(
        'inline-flex items-center px-1.5 py-0.5 rounded-md text-[9px] font-black uppercase tracking-wider',
        isPositive 
          ? 'bg-emerald-500/10 text-emerald-600' 
          : 'bg-red-500/10 text-red-600'
      )}
    >
      {isPositive ? '↑' : '↓'} {Math.abs(change).toFixed(0)}%
    </span>
  );
}