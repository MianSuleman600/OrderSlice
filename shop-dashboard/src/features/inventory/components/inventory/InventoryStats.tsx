'use client';

import { memo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { InventoryItem } from '@/src/features/inventory/types';
import { getInventoryHealthStatus, getStockValue } from '@/src/features/inventory/utils/inventoryCalculations';
import { inventoryService } from '@/src/features/inventory/services/inventoryService';
import { Package, AlertTriangle, XCircle, Wallet } from 'lucide-react';
import { cn } from '@/lib/utils';

interface InventoryStatsProps {
  items: InventoryItem[];
}

function StatCard({
  label,
  value,
  icon: Icon,
  variant = 'default',
}: {
  label: string;
  value: string | number;
  icon: React.ElementType;
  variant?: 'default' | 'warning' | 'danger' | 'success';
}) {
  const variants = {
    default: "bg-primary/10 text-primary border-primary/10",
    warning: "bg-primary/20 text-primary border-primary/20", // Themed for "Low"
    danger: "bg-destructive/10 text-destructive border-destructive/10",
    success: "bg-secondary text-secondary-foreground border-border", // Using secondary for value
  };

  return (
    <div className="bg-card border border-border rounded-2xl p-4 sm:p-5 shadow-sm hover:shadow-md transition-shadow flex items-center justify-between gap-3">
      <div className="space-y-1">
        <p className="text-[10px] sm:text-xs font-black uppercase tracking-[0.05em] text-muted-foreground">
          {label}
        </p>
        <p className="text-xl sm:text-2xl font-black tracking-tighter text-foreground">
          {value}
        </p>
      </div>
      <div className={cn(
        "w-10 h-10 sm:w-12 sm:h-12 rounded-xl border flex items-center justify-center shrink-0 transition-transform active:scale-95",
        variants[variant]
      )}>
        <Icon className="w-5 h-5 sm:w-6 sm:h-6" />
      </div>
    </div>
  );
}

export function InventoryStats({ items }: InventoryStatsProps) {
  // Authoritative shop-wide stats from the backend so headline counts stay
  // correct regardless of list filtering/pagination. Falls back to computing
  // from the loaded page while the query is loading or if it errors.
  const { data: stats } = useQuery({
    queryKey: ['inventory', 'stats'],
    queryFn: () => inventoryService.getInventoryStats(),
    staleTime: 30_000,
  });

  const total = stats?.totalItems ?? items.length;
  const low = stats?.lowStock ?? items.filter((item) => getInventoryHealthStatus(item) === 'low').length;
  const out = stats?.outOfStock ?? items.filter((item) => getInventoryHealthStatus(item) === 'out').length;
  const value = stats?.totalStockValue ?? items.reduce((sum, item) => sum + getStockValue(item), 0);

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
      <StatCard
        label="Total SKUs"
        value={total}
        icon={Package}
        variant="default"
      />
      <StatCard
        label="Low Stock"
        value={low}
        icon={AlertTriangle}
        variant="warning"
      />
      <StatCard
        label="Out of Stock"
        value={out}
        icon={XCircle}
        variant="danger"
      />
      <StatCard
        label="Stock Value"
        value={`${Math.round(value).toLocaleString()}`}
        icon={Wallet}
        variant="success"
      />
    </div>
  );
}

export const MemoizedInventoryStats = memo(InventoryStats);
