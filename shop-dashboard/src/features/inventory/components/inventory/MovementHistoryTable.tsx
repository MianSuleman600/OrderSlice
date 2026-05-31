'use client';

import { memo } from 'react';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { InventoryItem, InventoryMovement } from '@/src/features/inventory/types';
import { INVENTORY_MOVEMENT_LABELS } from '@/src/features/inventory/utils/constants';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';

interface MovementHistoryTableProps {
  movements: InventoryMovement[];
  itemMap: Map<string, InventoryItem>;
}

const isInbound = (type: InventoryMovement['type']) => {
  return ['purchase', 'return', 'transfer_in', 'adjustment', 'reservation_release'].includes(type);
};

export function MovementHistoryTable({ movements, itemMap }: MovementHistoryTableProps) {
  return (
    <div className="bg-card border border-border rounded-2xl overflow-hidden shadow-sm">
      <div className="px-5 py-4 border-b border-border bg-muted/20">
        <h3 className="text-[11px] font-black uppercase tracking-widest text-muted-foreground">
          Stock Movement Logs
        </h3>
      </div>
      <div className="overflow-x-auto">
        <Table>
          <TableHeader className="bg-muted/10">
            <TableRow className="border-border hover:bg-transparent">
              <TableHead className="w-35 text-[10px] font-bold uppercase tracking-wider">Date & Time</TableHead>
              <TableHead className="text-[10px] font-bold uppercase tracking-wider">Inventory Item</TableHead>
              <TableHead className="text-[10px] font-bold uppercase tracking-wider">Type</TableHead>
              <TableHead className="text-[10px] font-bold uppercase tracking-wider">Quantity</TableHead>
              <TableHead className="hidden md:table-cell text-[10px] font-bold uppercase tracking-wider">Notes</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {movements.slice(0, 10).map((entry) => {
              const item = itemMap.get(entry.itemId);
              const positive = isInbound(entry.type);
              const quantityLabel = `${positive ? '+' : '-'}${Math.abs(entry.quantity)}`;

              return (
                <TableRow key={entry.id} className="border-border hover:bg-muted/5 transition-colors">
                  <TableCell className="text-[11px] tabular-nums text-muted-foreground whitespace-nowrap">
                    {format(new Date(entry.createdAt), 'MMM dd, HH:mm')}
                  </TableCell>
                  <TableCell className="font-bold text-xs uppercase tracking-tight text-foreground">
                    {item?.name ?? 'Unknown item'}
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className="text-[9px] font-black uppercase py-0 h-5 border-border bg-background">
                      {INVENTORY_MOVEMENT_LABELS[entry.type]}
                    </Badge>
                  </TableCell>
                  <TableCell className={cn(
                    'text-xs font-black tabular-nums',
                    positive ? 'text-primary' : 'text-destructive'
                  )}>
                    {quantityLabel}
                  </TableCell>
                  <TableCell className="hidden md:table-cell max-w-50 truncate text-xs text-muted-foreground">
                    {entry.notes || '—'}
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

export const MemoizedMovementHistoryTable = memo(MovementHistoryTable);
