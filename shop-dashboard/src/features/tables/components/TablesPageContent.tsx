'use client';

import { useState } from 'react';
import { CircleCheck, CircleX, CircleAlert, Wrench, Plus, Sofa, Trees, Star, SunDim, RefreshCw, Table2 } from 'lucide-react';
import { useTables } from '../hooks/useTables';
import type { TableSection, TableStatus } from '../types';
import { Button } from '@/components/ui/button';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { cn } from '@/lib/utils';

const STATUS_ICON: Record<TableStatus, { icon: React.ReactNode; color: string; label: string }> = {
  available:   { icon: <CircleCheck className="h-4 w-4" />, color: 'border-green-400 bg-green-50 text-green-800', label: 'Available' },
  occupied:    { icon: <CircleX className="h-4 w-4" />, color: 'border-red-400 bg-red-50 text-red-800', label: 'Occupied' },
  reserved:    { icon: <CircleAlert className="h-4 w-4" />, color: 'border-yellow-400 bg-yellow-50 text-yellow-800', label: 'Reserved' },
  maintenance: { icon: <Wrench className="h-4 w-4" />, color: 'border-gray-400 bg-gray-100 text-gray-600', label: 'Maintenance' },
};

const SECTIONS: { key: TableSection | 'All'; label: string; icon: React.ReactNode }[] = [
  { key: 'All', label: 'All', icon: null },
  { key: 'Indoor', label: 'Indoor', icon: <Sofa className="h-4 w-4" /> },
  { key: 'Outdoor', label: 'Outdoor', icon: <Trees className="h-4 w-4" /> },
  { key: 'VIP', label: 'VIP', icon: <Star className="h-4 w-4" /> },
  { key: 'Balcony', label: 'Balcony', icon: <SunDim className="h-4 w-4" /> },
];

const STATUS_ORDER: TableStatus[] = ['available', 'occupied', 'reserved', 'maintenance'];

type SectionKey = TableSection | 'All';

export default function TablesPageContent() {
  const [section, setSection] = useState<SectionKey>('All');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [showBulkAdd, setShowBulkAdd] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const [confirmStatusTable, setConfirmStatusTable] = useState<{ id: string; current: TableStatus; next: TableStatus; label: string } | null>(null);

  const {
    tables, stats, isLoading, isError, error, refetch,
    createTable, isCreating,
    bulkCreateTables, isBulkCreating,
    updateStatus, isUpdatingStatus,
  } = useTables({
    section: section === 'All' ? undefined : section,
    status: statusFilter || undefined,
    limit: 100,
  });

  const filteredTables = statusFilter
    ? tables.filter((t) => t.status === statusFilter)
    : tables;

  const grouped = filteredTables.reduce<Record<string, typeof filteredTables>>((acc, t) => {
    if (!acc[t.section]) acc[t.section] = [];
    acc[t.section].push(t);
    return acc;
  }, {});

  const hasSectionFilter = section !== 'All';
  const sectionKeys = Object.keys(grouped);
  const hasTablesInView = sectionKeys.length > 0;

  const handleTableClick = (table: typeof tables[0]) => {
    const idx = STATUS_ORDER.indexOf(table.status);
    const next = STATUS_ORDER[(idx + 1) % STATUS_ORDER.length];
    const nextLabel = STATUS_ICON[next].label;
    setConfirmStatusTable({ id: table.id, current: table.status, next, label: nextLabel });
  };

  const confirmStatusChange = () => {
    if (!confirmStatusTable) return;
    updateStatus({ tableId: confirmStatusTable.id, status: confirmStatusTable.next });
    setConfirmStatusTable(null);
  };

  const statCards = [
    { label: 'Total', value: stats.total, className: 'bg-card border-border' },
    { label: 'Available', value: stats.available, className: 'border-green-200 bg-green-50', icon: CircleCheck, iconColor: 'text-green-600' },
    { label: 'Occupied', value: stats.occupied, className: 'border-red-200 bg-red-50', icon: CircleX, iconColor: 'text-red-600' },
    { label: 'Reserved', value: stats.reserved, className: 'border-yellow-200 bg-yellow-50', icon: CircleAlert, iconColor: 'text-yellow-600' },
    { label: 'Maintenance', value: stats.maintenance, className: 'border-gray-200 bg-gray-50', icon: Wrench, iconColor: 'text-gray-500' },
  ];

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <span className="flex h-2 w-2 rounded-full bg-primary animate-pulse" />
            <p className="text-xs font-black uppercase tracking-wider text-primary">Floor Management</p>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">Tables</h1>
          <p className="text-sm text-muted-foreground">Manage your dining tables and seating sections.</p>
        </div>
        <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowAdd(true)}
            className="w-full sm:w-auto"
          >
            <Plus className="h-4 w-4 mr-1.5" /> Add Table
          </Button>
          <Button
            size="sm"
            onClick={() => setShowBulkAdd(true)}
            className="w-full sm:w-auto"
          >
            <Plus className="h-4 w-4 mr-1.5" /> Bulk Add
          </Button>
        </div>
      </div>

      {/* Stats bar */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {statCards.map((s) => (
          <div key={s.label} className={cn('rounded-xl border p-3 text-center transition', s.className)}>
            <span className={cn('text-xs text-muted-foreground flex items-center justify-center gap-1', s.icon && 'font-medium')}>
              {s.icon && <s.icon className={cn('h-3.5 w-3.5', s.iconColor)} />}
              {s.label}
            </span>
            <p className={cn('text-xl font-bold mt-0.5', s.icon && s.iconColor)}>{s.value}</p>
          </div>
        ))}
      </div>

      {/* Section tabs + filter */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-3 border-b pb-3">
        <div className="flex gap-1.5 flex-wrap">
          {SECTIONS.map((s) => (
            <button
              key={s.key}
              onClick={() => setSection(s.key)}
              className={cn(
                'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider transition-colors border',
                section === s.key
                  ? 'bg-primary text-primary-foreground border-primary'
                  : 'bg-card text-muted-foreground border-border hover:bg-muted'
              )}
            >
              {s.icon} {s.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2 sm:ml-auto">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-8 rounded-lg border border-border bg-card px-2 text-xs font-bold text-muted-foreground uppercase tracking-wider"
          >
            <option value="">All status</option>
            <option value="available">Available</option>
            <option value="occupied">Occupied</option>
            <option value="reserved">Reserved</option>
            <option value="maintenance">Maintenance</option>
          </select>
          <Button variant="ghost" size="sm" className="h-8 px-2" onClick={() => refetch()}>
            <RefreshCw className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      {/* Error state */}
      {isError && (
        <div role="alert" className="rounded-xl border border-destructive/20 bg-destructive/5 p-4 text-sm text-destructive flex items-center justify-between">
          <span>Failed to load tables: {error || 'Unknown error'}</span>
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            <RefreshCw className="h-3 w-3 mr-1" /> Retry
          </Button>
        </div>
      )}

      {/* Loading state */}
      {isLoading && !isError && (
        <div className="space-y-8">
          {[1, 2].map((secIdx) => (
            <div key={secIdx}>
              <div className="h-4 w-24 bg-muted rounded animate-pulse mb-3" />
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="rounded-xl border-2 border-border/50 bg-card p-4 animate-pulse">
                    <div className="h-5 w-12 bg-muted rounded mx-auto mb-2" />
                    <div className="h-3 w-8 bg-muted rounded mx-auto mb-2" />
                    <div className="h-4 w-16 bg-muted rounded mx-auto" />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Floor grid */}
      {!isLoading && !isError && (
        <div className="space-y-8">
          {hasTablesInView ? (
            sectionKeys.map((sectionName) => (
              <div key={sectionName}>
                <h3 className="text-sm font-bold text-muted-foreground uppercase tracking-wider mb-3 flex items-center gap-1.5">
                  {SECTIONS.find((s) => s.key === sectionName)?.icon} {sectionName}
                  <span className="text-muted-foreground/40 font-normal ml-1">({grouped[sectionName].length})</span>
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3">
                  {grouped[sectionName].map((table) => {
                    const st = STATUS_ICON[table.status];
                    return (
                      <div
                        key={table.id}
                        className={cn(
                          'relative flex flex-col items-center justify-center gap-1 rounded-xl border-2 p-4 cursor-pointer transition-all hover:shadow-lg active:scale-95 select-none',
                          st.color
                        )}
                        onClick={() => handleTableClick(table)}
                      >
                        <span className="text-lg font-bold">{table.tableNumber}</span>
                        <span className="text-[11px] text-muted-foreground">{table.capacity} pax</span>
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium mt-0.5">
                          {st.icon} {st.label}
                        </span>
                        {table.activeOrderCount > 0 && (
                          <span className="absolute -top-2 -right-2 bg-red-500 text-white text-[10px] font-bold rounded-full h-5 w-5 flex items-center justify-center shadow">
                            {table.activeOrderCount}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))
          ) : (
            <div className="flex flex-col items-center justify-center py-20 text-center">
              <Table2 className="h-12 w-12 text-muted-foreground/30 mb-4" />
              <p className="text-lg font-bold text-foreground">
                {hasSectionFilter ? `No tables in "${section}" section` : 'No tables found'}
              </p>
              <p className="text-sm text-muted-foreground mt-1 max-w-sm">
                {hasSectionFilter
                  ? 'Try selecting a different section or add a table to this section.'
                  : 'Add your first table to start managing your floor layout.'}
              </p>
              <Button
                variant="outline"
                className="mt-4"
                onClick={() => setShowAdd(true)}
              >
                <Plus className="h-4 w-4 mr-1" /> Add Table
              </Button>
            </div>
          )}
        </div>
      )}

      {/* Status change confirmation */}
      <AlertDialog open={!!confirmStatusTable} onOpenChange={(open) => !open && setConfirmStatusTable(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Change table status?</AlertDialogTitle>
            <AlertDialogDescription>
              This will mark this table as <strong>{confirmStatusTable?.label}</strong>.
              {confirmStatusTable?.next === 'available' && confirmStatusTable?.current === 'occupied' && (
                <span className="block mt-2 text-amber-600 font-medium">Make sure the order is settled before marking as available.</span>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmStatusChange} disabled={isUpdatingStatus}>
              {isUpdatingStatus ? 'Updating...' : `Mark as ${confirmStatusTable?.label}`}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Bulk Add Dialog */}
      {showBulkAdd && (
        <BulkAddDialog
          onClose={() => setShowBulkAdd(false)}
          onSubmit={(data) => {
            bulkCreateTables(data);
            setShowBulkAdd(false);
          }}
          isSubmitting={isBulkCreating}
        />
      )}

      {/* Single Add Dialog */}
      {showAdd && (
        <SingleAddDialog
          onClose={() => setShowAdd(false)}
          onSubmit={(data) => {
            createTable(data);
            setShowAdd(false);
          }}
          isSubmitting={isCreating}
        />
      )}
    </div>
  );
}

function BulkAddDialog({
  onClose, onSubmit, isSubmitting,
}: {
  onClose: () => void;
  onSubmit: (data: { tables: { tableNumber: string; capacity: number; section: TableSection; status: TableStatus }[] }) => void;
  isSubmitting: boolean;
}) {
  const [prefix, setPrefix] = useState('A');
  const [startNum, setStartNum] = useState(1);
  const [count, setCount] = useState(10);
  const [capacity, setCapacity] = useState(4);
  const [section, setSection] = useState<TableSection>('Indoor');

  const generatePreview = () => {
    const tables = [];
    for (let i = 0; i < count; i++) {
      tables.push({
        tableNumber: `${prefix}${startNum + i}`,
        capacity,
        section,
        status: 'available' as TableStatus,
      });
    }
    return tables;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40" onClick={onClose}>
      <div className="bg-background rounded-xl shadow-2xl w-full max-w-md p-6 space-y-4" onClick={(e) => e.stopPropagation()}>
        <h2 className="text-lg font-bold">Bulk Add Tables</h2>

        <div className="grid grid-cols-2 gap-3">
          <label className="space-y-1">
            <span className="text-xs font-medium">Prefix</span>
            <input value={prefix} onChange={(e) => setPrefix(e.target.value.toUpperCase())}
              className="w-full border rounded px-2 py-1.5 text-sm" maxLength={2} />
          </label>
          <label className="space-y-1">
            <span className="text-xs font-medium">Start Number</span>
            <input type="number" value={startNum} onChange={(e) => setStartNum(Number(e.target.value))}
              className="w-full border rounded px-2 py-1.5 text-sm" min={1} />
          </label>
          <label className="space-y-1">
            <span className="text-xs font-medium">Count</span>
            <input type="number" value={count} onChange={(e) => setCount(Number(e.target.value))}
              className="w-full border rounded px-2 py-1.5 text-sm" min={1} max={100} />
          </label>
          <label className="space-y-1">
            <span className="text-xs font-medium">Capacity</span>
            <input type="number" value={capacity} onChange={(e) => setCapacity(Number(e.target.value))}
              className="w-full border rounded px-2 py-1.5 text-sm" min={1} max={20} />
          </label>
          <label className="col-span-2 space-y-1">
            <span className="text-xs font-medium">Section</span>
            <select value={section} onChange={(e) => setSection(e.target.value as TableSection)}
              className="w-full border rounded px-2 py-1.5 text-sm">
              <option value="Indoor">Indoor</option>
              <option value="Outdoor">Outdoor</option>
              <option value="VIP">VIP</option>
              <option value="Balcony">Balcony</option>
            </select>
          </label>
        </div>

        <div className="bg-muted rounded-lg p-3 text-sm">
          <p className="font-medium mb-1">Preview</p>
          <p className="text-muted-foreground">
            {generatePreview().map((t) => t.tableNumber).join(', ')}
          </p>
          <p className="text-xs text-muted-foreground mt-1">
            {count} tables, {capacity} pax each, {section}
          </p>
        </div>

        <div className="flex justify-end gap-3 pt-2">
          <Button variant="outline" size="sm" onClick={onClose}>Cancel</Button>
          <Button size="sm" onClick={() => onSubmit({ tables: generatePreview() })} disabled={isSubmitting}>
            {isSubmitting ? 'Adding...' : `Add ${count} Tables`}
          </Button>
        </div>
      </div>
    </div>
  );
}

function SingleAddDialog({
  onClose, onSubmit, isSubmitting,
}: {
  onClose: () => void;
  onSubmit: (data: { tableNumber: string; capacity: number; section: TableSection; status: TableStatus }) => void;
  isSubmitting: boolean;
}) {
  const [tableNumber, setTableNumber] = useState('');
  const [capacity, setCapacity] = useState(4);
  const [section, setSection] = useState<TableSection>('Indoor');

  const handleSubmit = () => {
    if (!tableNumber.trim()) return;
    onSubmit({ tableNumber: tableNumber.trim().toUpperCase(), capacity, section, status: 'available' });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40" onClick={onClose}>
      <div className="bg-background rounded-xl shadow-2xl w-full max-w-sm p-6 space-y-4" onClick={(e) => e.stopPropagation()}>
        <h2 className="text-lg font-bold">Add Table</h2>
        <div className="space-y-3">
          <label className="space-y-1">
            <span className="text-xs font-medium">Table Number</span>
            <input value={tableNumber} onChange={(e) => setTableNumber(e.target.value)}
              className="w-full border rounded px-2 py-1.5 text-sm" placeholder="e.g., A1" />
          </label>
          <label className="space-y-1">
            <span className="text-xs font-medium">Capacity</span>
            <input type="number" value={capacity} onChange={(e) => setCapacity(Number(e.target.value))}
              className="w-full border rounded px-2 py-1.5 text-sm" min={1} max={20} />
          </label>
          <label className="space-y-1">
            <span className="text-xs font-medium">Section</span>
            <select value={section} onChange={(e) => setSection(e.target.value as TableSection)}
              className="w-full border rounded px-2 py-1.5 text-sm">
              <option value="Indoor">Indoor</option>
              <option value="Outdoor">Outdoor</option>
              <option value="VIP">VIP</option>
              <option value="Balcony">Balcony</option>
            </select>
          </label>
        </div>
        <div className="flex justify-end gap-3 pt-2">
          <Button variant="outline" size="sm" onClick={onClose}>Cancel</Button>
          <Button size="sm" onClick={handleSubmit} disabled={isSubmitting || !tableNumber.trim()}>
            {isSubmitting ? 'Adding...' : 'Add Table'}
          </Button>
        </div>
      </div>
    </div>
  );
}
