'use client';

import { useState } from 'react';
import { useAvailableTables } from '../hooks/useAvailableTables';
import { CheckCircle2, Loader2, AlertCircle } from 'lucide-react';
import { cn } from '@/lib/utils';

const SECTION_ORDER = ['Indoor', 'Outdoor', 'VIP', 'Balcony'] as const;
const SECTION_ICON: Record<string, string> = {
  Indoor: '🏠',
  Outdoor: '🌳',
  VIP: '⭐',
  Balcony: '🌇',
};

type TablePickerProps = {
  shopId: string;
  value: string | null;
  onChange: (tableNumber: string) => void;
  onClear: () => void;
};

export default function TablePicker({ shopId, value, onChange, onClear }: TablePickerProps) {
  const { data: tables, isLoading, isError } = useAvailableTables(shopId);
  const [selectedSection, setSelectedSection] = useState<string | null>(null);

  const sections = SECTION_ORDER.filter((s) => tables?.some((t) => t.section === s));

  const filtered = selectedSection
    ? tables?.filter((t) => t.section === selectedSection) ?? []
    : tables ?? [];

  const grouped = filtered.reduce<Record<string, typeof filtered>>((acc, t) => {
    if (!acc[t.section]) acc[t.section] = [];
    acc[t.section].push(t);
    return acc;
  }, {});

  if (isLoading) {
    return (
      <div className="flex items-center gap-2 rounded-xl border border-neutral-100 bg-neutral-50 p-4 text-sm text-neutral-400">
        <Loader2 className="h-4 w-4 animate-spin" />
        Loading available tables…
      </div>
    );
  }

  if (isError) {
    return (
      <div className="flex items-center gap-2 rounded-xl border border-red-100 bg-red-50 p-4 text-sm text-red-500">
        <AlertCircle className="h-4 w-4" />
        Failed to load tables. Please try again.
      </div>
    );
  }

  if (!tables || tables.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-orange-200 bg-orange-50 p-4 text-center text-sm text-orange-600">
        🍽️ No available tables right now. Try Takeaway or Delivery instead.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Section filter chips */}
      {sections.length > 0 && (
        <div className="flex gap-2 overflow-x-auto scrollbar-none pb-1">
          {sections.map((sec) => (
            <button
              key={sec}
              type="button"
              onClick={() => setSelectedSection(sec === selectedSection ? null : sec)}
              className={cn(
                'shrink-0 rounded-full px-3 py-1.5 text-xs font-bold transition',
                sec === selectedSection
                  ? 'bg-orange-500 text-white'
                  : 'bg-neutral-100 text-neutral-500 hover:bg-neutral-200',
              )}
            >
              {SECTION_ICON[sec] ?? '🏠'} {sec}
            </button>
          ))}
        </div>
      )}

      {/* Floor grid */}
      <div className="space-y-4">
        {Object.entries(grouped).map(([section, sectionTables]) => (
          <div key={section}>
            <p className="mb-2 text-xs font-semibold text-neutral-400 uppercase tracking-wide">
              {SECTION_ICON[section] ?? '🏠'} {section}
            </p>
            <div className="flex flex-wrap gap-2">
              {sectionTables.map((table) => {
                const selected = value === table.tableNumber;
                return (
                  <button
                    key={table.id}
                    type="button"
                    onClick={() => (selected ? onClear() : onChange(table.tableNumber))}
                    className={cn(
                      'flex flex-col items-center justify-center w-20 h-20 rounded-xl border-2 transition-all',
                      selected
                        ? 'border-orange-500 bg-orange-50 text-orange-700 shadow-md'
                        : 'border-neutral-200 bg-white text-neutral-700 hover:border-orange-300 hover:shadow-sm',
                    )}
                  >
                    <span className="text-sm font-bold">{table.tableNumber}</span>
                    <span className="text-[10px] text-neutral-400">{table.capacity} pax</span>
                    {selected && (
                      <CheckCircle2 className="absolute mt-8 h-3.5 w-3.5 text-orange-500" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {value && (
        <div className="flex items-center justify-between rounded-lg bg-orange-50 px-3 py-2 text-sm">
          <span className="font-semibold text-orange-700">
            ✅ Table {value} selected
          </span>
          <button
            type="button"
            onClick={onClear}
            className="text-xs text-neutral-400 underline hover:text-neutral-600"
          >
            Change
          </button>
        </div>
      )}
    </div>
  );
}
