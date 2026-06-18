'use client';

import { memo } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { InventoryItem } from '@/src/features/inventory/types';
import {
  getInventoryHealthStatus,
  getInventoryStatusLabel,
  getStockValue,
} from '@/src/features/inventory/utils/inventoryCalculations';
import { INVENTORY_CATEGORY_LABELS } from '@/src/features/inventory/utils/constants';
import { MinusCircle, Pencil, Box } from 'lucide-react';
import { cn } from '@/lib/utils';

interface InventoryTableProps {
  items: InventoryItem[];
  onAdjust: (item: InventoryItem) => void;
  onEdit: (item: InventoryItem) => void;
}

const statusStyles: Record<string, string> = {
  out: 'bg-destructive/10 text-destructive border-destructive/20',
  low: 'bg-amber-500/10 text-amber-600 border-amber-500/20 dark:text-amber-400',
  healthy: 'bg-muted text-muted-foreground border-border',
  overstock: 'bg-secondary text-secondary-foreground border-border',
};

const barColors: Record<string, string> = {
  out: 'bg-destructive',
  low: 'bg-amber-500',
  healthy: 'bg-emerald-500',
  overstock: 'bg-primary',
};

function StockBar({ item }: { item: InventoryItem }) {
  const status = getInventoryHealthStatus(item);
  const parLevel = item.parLevel > 0 ? item.parLevel : item.currentStock || 1;
  const pct = Math.min(100, Math.round((item.availableStock / parLevel) * 100));

  return (
    <div className="space-y-1">
      <div className="flex items-baseline gap-1.5">
        <span className="text-sm font-bold tabular-nums">
          {item.availableStock}
        </span>
        <span className="text-[10px] font-normal text-muted-foreground uppercase">
          {item.unit}
        </span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
        <div
          className={cn('h-full rounded-full transition-all', barColors[status])}
          style={{ width: `${pct}%` }}
        />
      </div>
      <p className="text-[9px] text-muted-foreground tabular-nums">
        Par: {item.parLevel} {item.unit}
      </p>
    </div>
  );
}

export function InventoryTable({ items, onAdjust, onEdit }: InventoryTableProps) {
  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 px-4 rounded-3xl border-2 border-dashed border-border bg-muted/20">
        <Box className="w-10 h-10 text-muted-foreground/40 mb-3" />
        <p className="text-sm font-black uppercase tracking-widest text-muted-foreground">
          No items found
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Mobile card layout */}
      <div className="grid grid-cols-1 gap-4 md:hidden">
        {items.map((item) => {
          const status = getInventoryHealthStatus(item);
          return (
            <div key={item.id} className="bg-card border border-border rounded-2xl p-4 space-y-4 shadow-sm">
              <div className="flex justify-between items-start gap-4">
                <div>
                  <h4 className="font-black text-foreground uppercase tracking-tight">{item.name}</h4>
                  <p className="text-[10px] font-mono text-muted-foreground uppercase">{item.sku}</p>
                </div>
                <Badge variant="outline" className={cn('text-[10px] font-black uppercase shrink-0', statusStyles[status])}>
                  {getInventoryStatusLabel(status)}
                </Badge>
              </div>

              {/* Stock bar on mobile */}
              <div className="py-2 border-y border-border/50">
                <p className="text-[9px] font-black text-muted-foreground uppercase tracking-widest mb-2">
                  Stock Level
                </p>
                <StockBar item={item} />
              </div>

              <div className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <p className="text-[9px] font-black text-muted-foreground uppercase tracking-widest">Reserved</p>
                  <p className="font-bold text-foreground">{item.reservedStock} <span className="text-[10px] font-normal opacity-60">{item.unit}</span></p>
                </div>
                <div>
                  <p className="text-[9px] font-black text-muted-foreground uppercase tracking-widest">Stock Value</p>
                  <p className="font-bold text-foreground">Rs. {Math.round(getStockValue(item)).toLocaleString()}</p>
                </div>
              </div>

              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => onAdjust(item)}
                  className="flex-1 h-10 rounded-xl font-bold text-[11px] uppercase tracking-widest"
                >
                  <MinusCircle className="w-3.5 h-3.5 mr-1.5" /> Adjust Stock
                </Button>
                <Button
                  size="sm"
                  onClick={() => onEdit(item)}
                  className="flex-1 h-10 rounded-xl bg-primary text-primary-foreground font-black text-[11px] uppercase tracking-widest"
                >
                  <Pencil className="w-3.5 h-3.5 mr-1.5" /> Edit
                </Button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Desktop table layout — 5 columns */}
      <div className="hidden md:block bg-card border border-border rounded-2xl overflow-hidden shadow-sm">
        <Table>
          <TableHeader className="bg-muted/30">
            <TableRow className="hover:bg-transparent border-border">
              <TableHead className="text-[10px] font-black uppercase tracking-widest">Item</TableHead>
              <TableHead className="text-[10px] font-black uppercase tracking-widest">Category</TableHead>
              <TableHead className="text-[10px] font-black uppercase tracking-widest w-44">Stock Level</TableHead>
              <TableHead className="text-[10px] font-black uppercase tracking-widest">Status</TableHead>
              <TableHead className="text-[10px] font-black uppercase tracking-widest">Value</TableHead>
              <TableHead className="text-right text-[10px] font-black uppercase tracking-widest">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((item) => {
              const status = getInventoryHealthStatus(item);
              return (
                <TableRow key={item.id} className="border-border hover:bg-muted/20 transition-colors">
                  <TableCell>
                    <div className="py-1">
                      <p className="font-bold text-foreground text-sm uppercase tracking-tight">{item.name}</p>
                      <p className="text-[10px] font-mono text-muted-foreground tracking-tighter">{item.sku}</p>
                    </div>
                  </TableCell>

                  <TableCell className="text-xs font-medium text-muted-foreground">
                    {INVENTORY_CATEGORY_LABELS[item.category]}
                  </TableCell>

                  <TableCell className="w-44">
                    <StockBar item={item} />
                  </TableCell>

                  <TableCell>
                    <Badge
                      variant="outline"
                      className={cn('text-[9px] font-black uppercase tracking-tighter', statusStyles[status])}
                    >
                      {getInventoryStatusLabel(status)}
                    </Badge>
                  </TableCell>

                  <TableCell className="text-sm font-bold tabular-nums">
                    Rs. {Math.round(getStockValue(item)).toLocaleString()}
                  </TableCell>

                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-1">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => onAdjust(item)}
                        className="h-8 gap-1.5 rounded-lg text-[11px] font-bold uppercase tracking-widest"
                      >
                        <MinusCircle className="w-3.5 h-3.5" />
                        Adjust
                      </Button>
                      <Button
                        size="sm"
                        onClick={() => onEdit(item)}
                        className="h-8 gap-1.5 rounded-lg bg-primary text-primary-foreground text-[11px] font-bold uppercase tracking-widest"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        Edit
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

export const MemoizedInventoryTable = memo(InventoryTable);
