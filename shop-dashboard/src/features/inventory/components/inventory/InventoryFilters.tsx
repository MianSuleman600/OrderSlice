'use client';

import { Search, Filter, SlidersHorizontal } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { InventoryCategory, InventoryFilters as FiltersType, InventoryHealthStatus } from '@/src/features/inventory/types';
import { INVENTORY_CATEGORY_LABELS } from '@/src/features/inventory/utils/constants';
import { cn } from '@/lib/utils';

interface InventoryFiltersProps {
  filters: FiltersType;
  onChange: (next: FiltersType) => void;
  lowCount?: number;
  outCount?: number;
}

const STATUS_OPTIONS: Array<{ value: InventoryHealthStatus | 'all'; label: string }> = [
  { value: 'all', label: 'All Statuses' },
  { value: 'healthy', label: 'Healthy' },
  { value: 'low', label: 'Low Stock' },
  { value: 'out', label: 'Out of Stock' },
  { value: 'overstock', label: 'Overstock' },
];

const QUICK_FILTERS: Array<{
  status: InventoryHealthStatus | 'all';
  label: string;
  countKey?: 'low' | 'out';
}> = [
  { status: 'all', label: 'All' },
  { status: 'low', label: 'Low Stock', countKey: 'low' },
  { status: 'out', label: 'Out of Stock', countKey: 'out' },
  { status: 'healthy', label: 'Healthy' },
];

export function InventoryFilters({ filters, onChange, lowCount, outCount }: InventoryFiltersProps) {
  const getCount = (countKey?: 'low' | 'out'): number | undefined => {
    if (countKey === 'low') return lowCount;
    if (countKey === 'out') return outCount;
    return undefined;
  };

  return (
    <div className="w-full space-y-3 py-1">
      {/* Quick-filter tab strip */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-border/50 pb-3">
        {QUICK_FILTERS.map((tab) => {
          const count = getCount(tab.countKey);
          const isActive = filters.status === tab.status;

          return (
            <button
              key={tab.status}
              type="button"
              onClick={() => onChange({ ...filters, status: tab.status })}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all',
                isActive
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'text-muted-foreground hover:bg-muted hover:text-foreground',
              )}
            >
              {tab.label}
              {count !== undefined && count > 0 && (
                <span
                  className={cn(
                    'inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full px-1 text-[10px] font-black',
                    isActive
                      ? 'bg-primary-foreground/20 text-primary-foreground'
                      : tab.countKey === 'out'
                      ? 'bg-destructive/10 text-destructive'
                      : 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
                  )}
                >
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Search + category + status selects */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center">
        <div className="relative flex-1 group">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground group-focus-within:text-primary transition-colors" />
          <Input
            placeholder="Search by item or SKU..."
            value={filters.search ?? ''}
            onChange={(e) => onChange({ ...filters, search: e.target.value })}
            className="pl-10 h-11 bg-muted/40 border-border rounded-xl focus-visible:ring-primary/20 focus-visible:border-primary transition-all text-sm font-medium"
          />
        </div>

        <div className="flex flex-row items-center gap-2">
          <Select
            value={filters.category ?? 'all'}
            onValueChange={(value) =>
              onChange({ ...filters, category: value as InventoryCategory | 'all' })
            }
          >
            <SelectTrigger className="w-full h-11 rounded-xl border-border bg-muted/40 font-bold text-[11px] uppercase tracking-wider focus:ring-primary/20 md:w-45">
              <div className="flex items-center gap-2">
                <Filter className="w-3.5 h-3.5 text-muted-foreground" />
                <SelectValue placeholder="Category" />
              </div>
            </SelectTrigger>
            <SelectContent className="rounded-xl border-border">
              <SelectItem value="all" className="text-xs font-bold uppercase tracking-tight">All Categories</SelectItem>
              {Object.entries(INVENTORY_CATEGORY_LABELS).map(([value, label]) => (
                <SelectItem key={value} value={value} className="text-xs font-medium">
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={filters.status ?? 'all'}
            onValueChange={(value) =>
              onChange({ ...filters, status: value as InventoryHealthStatus | 'all' })
            }
          >
            <SelectTrigger className="w-full h-11 rounded-xl border-border bg-muted/40 font-bold text-[11px] uppercase tracking-wider focus:ring-primary/20 md:w-45">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="w-3.5 h-3.5 text-muted-foreground" />
                <SelectValue placeholder="Status" />
              </div>
            </SelectTrigger>
            <SelectContent className="rounded-xl border-border">
              {STATUS_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value} className="text-xs font-medium">
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
    </div>
  );
}
