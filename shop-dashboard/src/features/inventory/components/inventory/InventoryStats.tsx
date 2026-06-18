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
  activeStatus?: string;
  onFilterStatus?: (status: string) => void;
}

function StatCard({
  label,
  value,
  icon: Icon,
  variant = 'default',
  onClick,
  isActive,
}: {
  label: string;
  value: string | number;
  icon: React.ElementType;
  variant?: 'default' | 'warning' | 'danger' | 'success';
  onClick?: () => void;
  isActive?: boolean;
}) {
  const iconVariants = {
    default: 'bg-primary/10 text-primary border-primary/10',
    warning: 'bg-amber-500/15 text-amber-600 border-amber-500/20 dark:text-amber-400',
    danger: 'bg-destructive/10 text-destructive border-destructive/10',
    success: 'bg-secondary text-secondary-foreground border-border',
  };

  return (
    <div
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={onClick ? (e) => (e.key === 'Enter' || e.key === ' ') && onClick() : undefined}
      className={cn(
        'bg-card border rounded-2xl p-4 sm:p-5 shadow-sm transition-all flex items-center justify-between gap-3',
        onClick
          ? 'cursor-pointer hover:shadow-md hover:border-primary/30 select-none'
          : 'hover:shadow-md',
        isActive && 'border-primary ring-2 ring-primary/20 shadow-md',
        !isActive && !onClick && 'border-border',
        !isActive && onClick && 'border-border',
      )}
    >
      <div className="space-y-1">
        <p className="text-[10px] sm:text-xs font-black uppercase tracking-[0.05em] text-muted-foreground">
          {label}
        </p>
        <p className="text-xl sm:text-2xl font-black tracking-tighter text-foreground">
          {value}
        </p>
        {onClick && (
          <p className="text-[9px] font-medium text-muted-foreground/70 uppercase tracking-wider">
            {isActive ? 'Filtering active' : 'Click to filter'}
          </p>
        )}
      </div>
      <div className={cn(
        'w-10 h-10 sm:w-12 sm:h-12 rounded-xl border flex items-center justify-center shrink-0 transition-transform active:scale-95',
        iconVariants[variant],
      )}>
        <Icon className="w-5 h-5 sm:w-6 sm:h-6" />
      </div>
    </div>
  );
}

export function InventoryStats({ items, activeStatus, onFilterStatus }: InventoryStatsProps) {
  const { data: stats } = useQuery({
    queryKey: ['inventory', 'stats'],
    queryFn: () => inventoryService.getInventoryStats(),
    staleTime: 30_000,
  });

  const total = stats?.totalItems ?? items.length;
  const low = stats?.lowStock ?? items.filter((item) => getInventoryHealthStatus(item) === 'low').length;
  const out = stats?.outOfStock ?? items.filter((item) => getInventoryHealthStatus(item) === 'out').length;
  const value = stats?.totalStockValue ?? items.reduce((sum, item) => sum + getStockValue(item), 0);

  const handleFilterLow = onFilterStatus
    ? () => onFilterStatus(activeStatus === 'low' ? 'all' : 'low')
    : undefined;

  const handleFilterOut = onFilterStatus
    ? () => onFilterStatus(activeStatus === 'out' ? 'all' : 'out')
    : undefined;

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
        onClick={handleFilterLow}
        isActive={activeStatus === 'low'}
      />
      <StatCard
        label="Out of Stock"
        value={out}
        icon={XCircle}
        variant="danger"
        onClick={handleFilterOut}
        isActive={activeStatus === 'out'}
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
