'use client';

import { Search, Filter, SlidersHorizontal } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { InventoryCategory, InventoryFilters as FiltersType, InventoryHealthStatus } from '@/src/features/inventory/types';
import { INVENTORY_CATEGORY_LABELS } from '@/src/features/inventory/utils/constants';

interface InventoryFiltersProps {
  filters: FiltersType;
  onChange: (next: FiltersType) => void;
}

const STATUS_OPTIONS: Array<{ value: InventoryHealthStatus | 'all'; label: string }> = [
  { value: 'all', label: 'All Statuses' },
  { value: 'healthy', label: 'Healthy' },
  { value: 'low', label: 'Low Stock' },
  { value: 'out', label: 'Out of Stock' },
  { value: 'overstock', label: 'Overstock' },
];

export function InventoryFilters({ filters, onChange }: InventoryFiltersProps) {
  return (
    <div className="w-full flex flex-col md:flex-row items-stretch md:items-center gap-3 py-1">
      {/* Search Input Container */}
      <div className="relative flex-1 group">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground group-focus-within:text-primary transition-colors" />
        <Input
          placeholder="Search by item or SKU..."
          value={filters.search ?? ''}
          onChange={(e) => onChange({ ...filters, search: e.target.value })}
          className="pl-10 h-11 bg-muted/40 border-border rounded-xl focus-visible:ring-primary/20 focus-visible:border-primary transition-all text-sm font-medium"
        />
      </div>

      {/* Select Group */}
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
  );
}
