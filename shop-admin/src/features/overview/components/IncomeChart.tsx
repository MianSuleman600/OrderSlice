'use client';

import { useEffect, useMemo, useState } from 'react';
import { endOfDay, parseISO, startOfDay, subDays, subYears } from 'date-fns';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ChevronDown, SlidersHorizontal } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useIncomeChart } from '@/hooks/useOverview';
import { formatChartDate, formatCurrencyPKR, formatCurrencyPKRCompact } from '@/lib/formatters';

type IncomeRange = 'yesterday' | '7d' | '30d' | '1y' | 'all';

type IncomePoint = {
  date: string;
  income: number;
};

type ThemeColors = {
  border: string;
  card: string;
  cardForeground: string;
  primary: string;
  primarySoft: string;
  primaryTint: string;
};

const RANGE_LABELS: Record<IncomeRange, string> = {
  yesterday: 'Yesterday',
  '7d': 'Last 7 Days',
  '30d': 'Last 30 Days',
  '1y': 'Last Year',
  all: 'Lifetime',
};

const DEFAULT_THEME_COLORS: ThemeColors = {
  border: 'hsl(15 50% 90%)',
  card: 'hsl(0 0% 100%)',
  cardForeground: 'hsl(210 20% 10%)',
  primary: 'hsl(15 90% 55%)',
  primarySoft: 'rgba(234, 91, 46, 0.2)',
  primaryTint: 'rgba(234, 91, 46, 0.08)',
};

export default function IncomeChart() {
  const { data, isLoading } = useIncomeChart();
  const [isMobile, setIsMobile] = useState(false);
  const [range, setRange] = useState<IncomeRange>('30d');
  const [themeColors, setThemeColors] = useState<ThemeColors>(DEFAULT_THEME_COLORS);

  useEffect(() => {
    const mediaQuery = window.matchMedia('(max-width: 640px)');
    const updateViewport = () => setIsMobile(mediaQuery.matches);

    updateViewport();
    mediaQuery.addEventListener('change', updateViewport);

    return () => mediaQuery.removeEventListener('change', updateViewport);
  }, []);

  useEffect(() => {
    const updateThemeColors = () => {
      const styles = getComputedStyle(document.documentElement);

      setThemeColors({
        border: styles.getPropertyValue('--color-border').trim() || DEFAULT_THEME_COLORS.border,
        card: styles.getPropertyValue('--color-card').trim() || DEFAULT_THEME_COLORS.card,
        cardForeground: styles.getPropertyValue('--color-card-foreground').trim() || DEFAULT_THEME_COLORS.cardForeground,
        primary: styles.getPropertyValue('--color-primary').trim() || DEFAULT_THEME_COLORS.primary,
        primarySoft: `color-mix(in srgb, ${styles.getPropertyValue('--color-primary').trim() || DEFAULT_THEME_COLORS.primary} 18%, transparent)`,
        primaryTint: `color-mix(in srgb, ${styles.getPropertyValue('--color-primary').trim() || DEFAULT_THEME_COLORS.primary} 10%, transparent)`,
      });
    };

    updateThemeColors();

    const observer = new MutationObserver(updateThemeColors);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'style'] });

    return () => observer.disconnect();
  }, []);

  const filteredIncomeData = useMemo(() => {
    const incomeData: IncomePoint[] = data ?? [];

    if (!incomeData.length || range === 'all') {
      return incomeData;
    }

    const latestEntry = incomeData.reduce((latest: IncomePoint, entry: IncomePoint) =>
      parseISO(entry.date) > parseISO(latest.date) ? entry : latest
    );

    const latestDate = endOfDay(parseISO(latestEntry.date));
    const latestDayStart = startOfDay(latestDate);

    if (range === 'yesterday') {
      const yesterday = startOfDay(subDays(latestDayStart, 1)).getTime();

      return incomeData.filter((entry) => startOfDay(parseISO(entry.date)).getTime() === yesterday);
    }

    const cutoffDate = range === '1y'
      ? subYears(latestDate, 1)
      : range === '7d'
        ? subDays(latestDate, 7)
        : subDays(latestDate, 30);

    return incomeData.filter((entry) => parseISO(entry.date).getTime() >= cutoffDate.getTime());
  }, [data, range]);

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Daily Income</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-80 animate-pulse rounded bg-muted"></div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="w-full shadow-[0_12px_30px_rgba(0,0,0,0.05)]">
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <CardTitle className="text-lg sm:text-xl">Daily Income</CardTitle>
          <p className="text-sm text-muted-foreground">
            View income in Pakistani rupees for {RANGE_LABELS[range].toLowerCase()}.
          </p>
        </div>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="outline"
              size="sm"
              className="w-full justify-between sm:w-auto"
              style={{
                borderColor: themeColors.primarySoft,
                backgroundColor: themeColors.primaryTint,
                color: themeColors.primary,
              }}
            >
              <span className="flex items-center gap-2">
                <SlidersHorizontal className="h-4 w-4" />
                {RANGE_LABELS[range]}
              </span>
              <ChevronDown className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="end"
            className="w-44"
            style={{
              borderColor: themeColors.primarySoft,
              color: themeColors.primary,
            }}
          >
            <DropdownMenuRadioGroup value={range} onValueChange={(value) => setRange(value as IncomeRange)}>
              <DropdownMenuRadioItem value="yesterday">Yesterday</DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="7d">Last 7 Days</DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="30d">Last 30 Days</DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="1y">Last Year</DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="all">Lifetime</DropdownMenuRadioItem>
            </DropdownMenuRadioGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </CardHeader>

      <CardContent className="px-3 sm:px-6">
        <ResponsiveContainer width="100%" height={isMobile ? 220 : 260}>
          <BarChart
            data={filteredIncomeData}
            margin={{ top: 8, right: isMobile ? 4 : 8, left: isMobile ? 0 : 8, bottom: 0 }}
          >
            <CartesianGrid stroke={themeColors.border} strokeDasharray="3 3" vertical={false} />
            <XAxis
              dataKey="date"
              tickFormatter={formatChartDate}
              tickLine={false}
              axisLine={false}
              minTickGap={isMobile ? 32 : 24}
              tick={{ fontSize: isMobile ? 10 : 11, fill: themeColors.primary }}
            />
            <YAxis
              tickFormatter={formatCurrencyPKRCompact}
              tickLine={false}
              axisLine={false}
              hide={isMobile}
              width={64}
              tick={{ fontSize: 11, fill: themeColors.primary }}
            />
            <Tooltip
              cursor={false}
              contentStyle={{
                backgroundColor: themeColors.card,
                border: `1px solid ${themeColors.border}`,
                borderRadius: '12px',
                boxShadow: '0 12px 24px rgba(0, 0, 0, 0.12)',
                color: themeColors.cardForeground,
                padding: isMobile ? '8px 10px' : '10px 12px',
              }}
              itemStyle={{ color: themeColors.cardForeground }}
              labelStyle={{ color: themeColors.cardForeground, fontWeight: 600 }}
              formatter={(value) => [formatCurrencyPKR(value as number), 'Income']}
              labelFormatter={(label) => formatChartDate(String(label))}
            />
            <Bar
              dataKey="income"
              fill={themeColors.primary}
              radius={[6, 6, 0, 0]}
              maxBarSize={isMobile ? 14 : 18}
              activeBar={{
                fill: themeColors.primary,
                stroke: themeColors.primary,
                strokeOpacity: 0.18,
                strokeWidth: isMobile ? 3 : 4,
              }}
            />
          </BarChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}

