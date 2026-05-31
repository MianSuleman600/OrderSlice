'use client';

import { useMemo } from 'react';
import { TrendingDown, AlertTriangle, AlertCircle, CheckCircle2, Loader2, Inbox } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useInventory } from '../hooks/useInventory';

type ForecastItem = {
  id: string;
  name: string;
  sku: string;
  currentStock: number;
  reorderPoint: number;
  parLevel: number;
  dailyConsumption: number;
  estimatedDaysRemaining: number;
  suggestedReorder: number;
  health: 'critical' | 'warning' | 'healthy' | 'overstocked';
};

function getHealth(estimatedDays: number, currentStock: number, reorderPoint: number): ForecastItem['health'] {
  if (currentStock <= 0) return 'critical';
  if (estimatedDays <= 3) return 'critical';
  if (estimatedDays <= 7 || currentStock <= reorderPoint) return 'warning';
  if (currentStock > reorderPoint * 3 && reorderPoint > 0) return 'overstocked';
  return 'healthy';
}

export function InventoryForecast() {
  const { items, isLoading, error } = useInventory();

  const forecastItems: ForecastItem[] = useMemo(() => {
    if (!items || items.length === 0) return [];

    return items.map((item: any) => {
      const currentStock = Number(item.currentStock) || 0;
      const reorderPoint = Number(item.reorderPoint) || 0;
      const parLevel = Number(item.parLevel) || 0;
      const averageDailyConsumption = parLevel > 0 ? (parLevel - currentStock) / 30 : 0;

      if (averageDailyConsumption <= 0) {
        return {
          id: item.id, name: item.name, sku: item.sku,
          currentStock, reorderPoint, parLevel,
          dailyConsumption: 0, estimatedDaysRemaining: 999,
          suggestedReorder: Math.max(0, parLevel - currentStock),
          health: currentStock === 0 ? 'critical' as const : 'healthy' as const,
        };
      }

      const estimatedDaysRemaining = Math.max(0, currentStock / averageDailyConsumption);
      return {
        id: item.id, name: item.name, sku: item.sku,
        currentStock, reorderPoint, parLevel,
        dailyConsumption: Number(averageDailyConsumption.toFixed(2)),
        estimatedDaysRemaining: Math.round(estimatedDaysRemaining),
        suggestedReorder: Math.max(0, parLevel - currentStock),
        health: getHealth(estimatedDaysRemaining, currentStock, reorderPoint),
      };
    }).sort((a, b) => a.estimatedDaysRemaining - b.estimatedDaysRemaining);
  }, [items]);

  const healthStyles: Record<string, { icon: any; color: string; label: string }> = {
    critical: { icon: AlertCircle, color: 'text-red-600 bg-red-50 dark:bg-red-950/20', label: 'Critical' },
    warning: { icon: AlertTriangle, color: 'text-amber-600 bg-amber-50 dark:bg-amber-950/20', label: 'Warning' },
    healthy: { icon: CheckCircle2, color: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/20', label: 'Healthy' },
    overstocked: { icon: TrendingDown, color: 'text-blue-600 bg-blue-50 dark:bg-blue-950/20', label: 'Overstocked' },
  };

  return (
    <Card className="shadow-sm">
      <CardHeader>
        <CardTitle className="text-lg flex items-center gap-2">
          <TrendingDown className="h-5 w-5 text-primary" />
          Inventory Forecast
        </CardTitle>
        <p className="text-sm text-muted-foreground">
          Predicted stockout dates based on consumption rates
        </p>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
          </div>
        ) : error ? (
          <div className="text-center py-8 text-sm text-destructive">
            Failed to load inventory data
          </div>
        ) : forecastItems.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <Inbox className="h-12 w-12 text-muted-foreground/40 mb-4" />
            <p className="text-lg font-medium text-muted-foreground">No inventory items</p>
            <p className="text-sm text-muted-foreground/60 mt-1">
              Add inventory items to see forecasts
            </p>
          </div>
        ) : (
          <>
            {/* Summary Cards */}
            <div className="grid grid-cols-3 gap-4 mb-6">
              <div className="rounded-xl border p-4 bg-red-50/50 dark:bg-red-950/10">
                <p className="text-[10px] font-black uppercase tracking-wider text-red-600">Critical</p>
                <p className="text-2xl font-bold text-red-600">{forecastItems.filter(i => i.health === 'critical').length}</p>
              </div>
              <div className="rounded-xl border p-4 bg-amber-50/50 dark:bg-amber-950/10">
                <p className="text-[10px] font-black uppercase tracking-wider text-amber-600">Warning</p>
                <p className="text-2xl font-bold text-amber-600">{forecastItems.filter(i => i.health === 'warning').length}</p>
              </div>
              <div className="rounded-xl border p-4 bg-emerald-50/50 dark:bg-emerald-950/10">
                <p className="text-[10px] font-black uppercase tracking-wider text-emerald-600">Healthy</p>
                <p className="text-2xl font-bold text-emerald-600">{forecastItems.filter(i => i.health === 'healthy').length}</p>
              </div>
            </div>

            {/* Forecast Table */}
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-[10px] font-black uppercase tracking-widest">Item</TableHead>
                    <TableHead className="text-[10px] font-black uppercase tracking-widest text-right">Stock</TableHead>
                    <TableHead className="text-[10px] font-black uppercase tracking-widest text-right">Daily Use</TableHead>
                    <TableHead className="text-[10px] font-black uppercase tracking-widest text-right">Days Left</TableHead>
                    <TableHead className="text-[10px] font-black uppercase tracking-widest text-right">Reorder Qty</TableHead>
                    <TableHead className="text-[10px] font-black uppercase tracking-widest text-center">Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {forecastItems.slice(0, 20).map((item) => {
                    const style = healthStyles[item.health];
                    const Icon = style.icon;
                    return (
                      <TableRow key={item.id} className="hover:bg-muted/20">
                        <TableCell>
                          <p className="text-sm font-medium">{item.name}</p>
                          <p className="text-[10px] text-muted-foreground">{item.sku}</p>
                        </TableCell>
                        <TableCell className="text-right text-sm font-mono">{item.currentStock}</TableCell>
                        <TableCell className="text-right text-sm font-mono">{item.dailyConsumption || '-'}</TableCell>
                        <TableCell className="text-right">
                          <span className={`text-sm font-bold font-mono ${item.estimatedDaysRemaining < 7 ? 'text-red-600' : item.estimatedDaysRemaining < 14 ? 'text-amber-600' : 'text-emerald-600'}`}>
                            {item.estimatedDaysRemaining >= 999 ? '\u221E' : `${item.estimatedDaysRemaining}d`}
                          </span>
                        </TableCell>
                        <TableCell className="text-right text-sm font-mono">{item.suggestedReorder > 0 ? item.suggestedReorder : '-'}</TableCell>
                        <TableCell className="text-center">
                          <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase tracking-tight ${style.color}`}>
                            <Icon className="h-3 w-3" />
                            {style.label}
                          </span>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
