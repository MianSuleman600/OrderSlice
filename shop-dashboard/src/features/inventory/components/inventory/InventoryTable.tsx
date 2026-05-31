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
  low: 'bg-primary/20 text-primary border-primary/30 animate-pulse-subtle',
  healthy: 'bg-muted text-muted-foreground border-border',
  overstock: 'bg-secondary text-secondary-foreground border-border',
};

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
                <Badge variant="outline" className={cn('text-[10px] font-black uppercase', statusStyles[status])}>
                  {getInventoryStatusLabel(status)}
                </Badge>
              </div>

              <div className="grid grid-cols-2 gap-4 py-2 border-y border-border/50">
                <div>
                  <p className="text-[9px] font-black text-muted-foreground uppercase tracking-widest">Available</p>
                  <p className="text-sm font-bold text-foreground">{item.availableStock} <span className="text-[10px] font-medium opacity-60">{item.unit}</span></p>
                </div>
                <div>
                  <p className="text-[9px] font-black text-muted-foreground uppercase tracking-widest">Reserved</p>
                  <p className="text-sm font-bold text-foreground">{item.reservedStock} <span className="text-[10px] font-medium opacity-60">{item.unit}</span></p>
                </div>
                <div>
                  <p className="text-[9px] font-black text-muted-foreground uppercase tracking-widest">On Hand</p>
                  <p className="text-sm font-bold text-foreground">{item.currentStock} <span className="text-[10px] font-medium opacity-60">{item.unit}</span></p>
                </div>
                <div>
                  <p className="text-[9px] font-black text-muted-foreground uppercase tracking-widest">Stock Value</p>
                  <p className="text-sm font-bold text-foreground">Rs. {Math.round(getStockValue(item)).toLocaleString()}</p>
                </div>
              </div>

              <div className="flex gap-2">
                <Button size="sm" variant="outline" onClick={() => onAdjust(item)} className="flex-1 h-10 rounded-xl font-bold text-[11px] uppercase tracking-widest">
                  <MinusCircle className="w-3.5 h-3.5 mr-1.5" /> Adjust
                </Button>
                <Button size="sm" onClick={() => onEdit(item)} className="flex-1 h-10 rounded-xl bg-primary text-primary-foreground font-black text-[11px] uppercase tracking-widest">
                  <Pencil className="w-3.5 h-3.5 mr-1.5" /> Edit
                </Button>
              </div>
            </div>
          );
        })}
      </div>

      <div className="hidden md:block bg-card border border-border rounded-2xl overflow-hidden shadow-sm">
        <Table>
          <TableHeader className="bg-muted/30">
            <TableRow className="hover:bg-transparent border-border">
              <TableHead className="text-[10px] font-black uppercase tracking-widest">Item Detail</TableHead>
              <TableHead className="text-[10px] font-black uppercase tracking-widest">Category</TableHead>
              <TableHead className="text-[10px] font-black uppercase tracking-widest">Available</TableHead>
              <TableHead className="text-[10px] font-black uppercase tracking-widest">Reserved</TableHead>
              <TableHead className="text-[10px] font-black uppercase tracking-widest">Status</TableHead>
              <TableHead className="text-[10px] font-black uppercase tracking-widest">Total Value</TableHead>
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
                  <TableCell>
                    <div className="flex flex-col">
                      <span className="text-sm font-bold">
                        {item.availableStock} <span className="text-[10px] font-normal text-muted-foreground uppercase">{item.unit}</span>
                      </span>
                      <span className="text-[9px] text-muted-foreground">On hand: {item.currentStock}</span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <span className="text-sm font-bold tabular-nums">{item.reservedStock}</span>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className={cn('text-[9px] font-black uppercase tracking-tighter', statusStyles[status])}>
                      {getInventoryStatusLabel(status)}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-sm font-bold tabular-nums">
                    Rs. {Math.round(getStockValue(item)).toLocaleString()}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-2">
                      <Button size="icon" variant="ghost" onClick={() => onAdjust(item)} className="h-8 w-8 rounded-lg hover:bg-primary/10 hover:text-primary">
                        <MinusCircle className="w-4 h-4" />
                      </Button>
                      <Button size="icon" variant="ghost" onClick={() => onEdit(item)} className="h-8 w-8 rounded-lg hover:bg-primary hover:text-primary-foreground">
                        <Pencil className="w-4 h-4" />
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
