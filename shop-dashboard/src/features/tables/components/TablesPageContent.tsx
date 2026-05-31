'use client';

import { useState } from 'react';
import { CircleCheck, CircleX, CircleAlert, Wrench, Plus, Sofa, Trees, Star, SunDim } from 'lucide-react';
import { useTables } from '../hooks/useTables';
import type { TableSection, TableStatus } from '../types';

const STATUS_ICON: Record<TableStatus, { icon: React.ReactNode; color: string; label: string }> = {
  available:   { icon: <CircleCheck className="h-4 w-4 text-green-600" />, color: 'bg-green-100 border-green-400 text-green-800', label: 'Available' },
  occupied:    { icon: <CircleX className="h-4 w-4 text-red-600" />, color: 'bg-red-100 border-red-400 text-red-800', label: 'Occupied' },
  reserved:    { icon: <CircleAlert className="h-4 w-4 text-yellow-600" />, color: 'bg-yellow-100 border-yellow-400 text-yellow-800', label: 'Reserved' },
  maintenance: { icon: <Wrench className="h-4 w-4 text-gray-500" />, color: 'bg-gray-200 border-gray-400 text-gray-600', label: 'Maintenance' },
};

const SECTIONS: { key: TableSection | 'All'; label: string; icon: React.ReactNode }[] = [
  { key: 'All', label: 'All', icon: null },
  { key: 'Indoor', label: 'Indoor', icon: <Sofa className="h-4 w-4" /> },
  { key: 'Outdoor', label: 'Outdoor', icon: <Trees className="h-4 w-4" /> },
  { key: 'VIP', label: 'VIP', icon: <Star className="h-4 w-4" /> },
  { key: 'Balcony', label: 'Balcony', icon: <SunDim className="h-4 w-4" /> },
];

export default function TablesPageContent() {
  const [section, setSection] = useState<TableSection | 'All'>('All');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [showBulkAdd, setShowBulkAdd] = useState(false);
  const [showAdd, setShowAdd] = useState(false);

  const {
    tables, stats, isLoading,
    createTable, isCreating,
    bulkCreateTables, isBulkCreating,
    updateStatus, isUpdatingStatus,
    deleteTable,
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

  const cycleStatus = (table: typeof tables[0]) => {
    const order: TableStatus[] = ['available', 'occupied', 'reserved', 'maintenance'];
    const idx = order.indexOf(table.status);
    const next = order[(idx + 1) % order.length];
    updateStatus({ tableId: table.id, status: next });
  };

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Tables</h1>
          <p className="text-sm text-muted-foreground">Manage your dining tables</p>
        </div>
        <div className="flex gap-3">
          <button
            onClick={() => { setShowBulkAdd(true); setShowAdd(false); }}
            className="px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:opacity-90 transition"
          >
            + Bulk Add
          </button>
          <button
            onClick={() => { setShowAdd(true); setShowBulkAdd(false); }}
            className="px-4 py-2 border border-input rounded-lg hover:bg-accent transition"
          >
            + Add Single
          </button>
        </div>
      </div>

      {/* Stats bar */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <div className="rounded-xl border bg-card p-3 text-center">
          <span className="text-xs text-muted-foreground">Total</span>
          <p className="text-xl font-bold">{stats.total}</p>
        </div>
        <div className="rounded-xl border border-green-200 bg-green-50 p-3 text-center">
          <span className="text-xs text-green-600 flex items-center justify-center gap-1"><CircleCheck className="h-3.5 w-3.5" /> Available</span>
          <p className="text-xl font-bold text-green-700">{stats.available}</p>
        </div>
        <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-center">
          <span className="text-xs text-red-600 flex items-center justify-center gap-1"><CircleX className="h-3.5 w-3.5" /> Occupied</span>
          <p className="text-xl font-bold text-red-700">{stats.occupied}</p>
        </div>
        <div className="rounded-xl border border-yellow-200 bg-yellow-50 p-3 text-center">
          <span className="text-xs text-yellow-600 flex items-center justify-center gap-1"><CircleAlert className="h-3.5 w-3.5" /> Reserved</span>
          <p className="text-xl font-bold text-yellow-700">{stats.reserved}</p>
        </div>
        <div className="rounded-xl border border-gray-200 bg-gray-50 p-3 text-center">
          <span className="text-xs text-gray-500 flex items-center justify-center gap-1"><Wrench className="h-3.5 w-3.5" /> Maintenance</span>
          <p className="text-xl font-bold text-gray-600">{stats.maintenance}</p>
        </div>
      </div>

      {/* Section tabs */}
      <div className="flex gap-2 flex-wrap border-b pb-2">
        {SECTIONS.map((s) => (
          <button
            key={s.key}
            onClick={() => setSection(s.key)}
            className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-sm font-medium transition ${
              section === s.key
                ? 'bg-primary text-primary-foreground'
                : 'hover:bg-accent'
            }`}
          >
            {s.icon} {s.label}
          </button>
        ))}
        <div className="flex-1" />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="text-sm border rounded px-2 py-1"
        >
          <option value="">All status</option>
          <option value="available">Available</option>
          <option value="occupied">Occupied</option>
          <option value="reserved">Reserved</option>
          <option value="maintenance">Maintenance</option>
        </select>
      </div>

      {/* Loading */}
      {isLoading && (
        <div className="flex items-center justify-center py-20">
          <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full" />
        </div>
      )}

      {/* Floor grid */}
      {!isLoading && (
        <div className="space-y-8">
          {Object.entries(grouped).map(([sectionName, sectionTables]) => (
            <div key={sectionName}>
              <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-3 flex items-center gap-1.5">
                {SECTIONS.find((s) => s.key === sectionName)?.icon} {sectionName}
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3">
                {sectionTables.map((table) => {
                  const st = STATUS_ICON[table.status];
                  return (
                    <div
                      key={table.id}
                      className={`relative flex flex-col items-center justify-center gap-1 rounded-xl border-2 p-3 cursor-pointer transition-all hover:scale-105 hover:shadow-lg active:scale-95 ${st.color}`}
                      onClick={() => cycleStatus(table)}
                      title={`Click to cycle status (currently: ${st.label})`}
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
          ))}

          {filteredTables.length === 0 && (
            <div className="text-center py-20 text-muted-foreground">
              <p className="text-4xl mb-2">—</p>
              <p>No tables found. Add your first table!</p>
            </div>
          )}
        </div>
      )}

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
          <button onClick={onClose} className="px-4 py-2 border rounded-lg text-sm hover:bg-accent">
            Cancel
          </button>
          <button
            onClick={() => onSubmit({ tables: generatePreview() })}
            disabled={isSubmitting}
            className="px-4 py-2 bg-primary text-primary-foreground rounded-lg text-sm hover:opacity-90 disabled:opacity-50"
          >
            {isSubmitting ? 'Adding...' : `Add ${count} Tables`}
          </button>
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
          <button onClick={onClose} className="px-4 py-2 border rounded-lg text-sm hover:bg-accent">Cancel</button>
          <button onClick={handleSubmit} disabled={isSubmitting || !tableNumber.trim()}
            className="px-4 py-2 bg-primary text-primary-foreground rounded-lg text-sm hover:opacity-90 disabled:opacity-50">
            {isSubmitting ? 'Adding...' : 'Add Table'}
          </button>
        </div>
      </div>
    </div>
  );
}
