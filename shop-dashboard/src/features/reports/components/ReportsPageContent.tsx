'use client';

import { type ElementType, useMemo, useState } from 'react';
import { ArrowDownToLine, ChartPie, FileBarChart2, FileClock, Search, RotateCcw, X, Check, BarChart3 } from 'lucide-react';
import { PlanFeatureGate } from '@/components/PlanFeatureGate';
import { Button } from '@/components/ui/button';
import { useReports } from '@/src/features/reports/hooks/useReports';
import { reportsService } from '@/src/features/reports/services/reportsService';
import { createReportCsv, filterReports, getReportStats } from '@/src/features/reports/utils/reportsLogic';
import { ReportFilters, ReportLevel, ReportRecord, ReportStatus, ReportType } from '@/src/features/reports/types';
import { cn } from '@/lib/utils';

const TYPE_OPTIONS: { value: ReportFilters['type']; label: string; color: string }[] = [
  { value: 'all', label: 'All Types', color: 'bg-muted text-muted-foreground' },
  { value: 'sales', label: 'Sales', color: 'bg-blue-500/10 text-blue-600' },
  { value: 'inventory', label: 'Inventory', color: 'bg-emerald-500/10 text-emerald-600' },
  { value: 'orders', label: 'Orders', color: 'bg-amber-500/10 text-amber-600' },
  { value: 'payments', label: 'Payments', color: 'bg-purple-500/10 text-purple-600' },
];

const STATUS_OPTIONS: { value: ReportFilters['status']; label: string; color: string }[] = [
  { value: 'all', label: 'All Status', color: 'bg-muted text-muted-foreground' },
  { value: 'ready', label: 'Ready', color: 'bg-emerald-500/10 text-emerald-600' },
  { value: 'processing', label: 'Processing', color: 'bg-amber-500/10 text-amber-600' },
  { value: 'failed', label: 'Failed', color: 'bg-red-500/10 text-red-600' },
];

const TYPE_LABEL: Record<ReportType, string> = {
  sales: 'Sales',
  inventory: 'Inventory',
  orders: 'Orders',
  payments: 'Payments',
};

const STATUS_STYLE: Record<ReportStatus, string> = {
  ready: 'bg-primary/10 text-primary border-primary/20',
  processing: 'bg-tertiary text-tertiary-foreground border-border',
  failed: 'bg-destructive/10 text-destructive border-destructive/20',
};

function saveCsv(filename: string, content: string) {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

interface FilterChipProps {
  label: string;
  isActive: boolean;
  onClick: () => void;
  colorClass?: string;
}

function FilterChip({ label, isActive, onClick, colorClass = 'bg-muted text-muted-foreground' }: FilterChipProps) {
  return (
    <button
      type="button"
      aria-pressed={isActive}
      onClick={onClick}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-black uppercase tracking-wider transition-all',
        isActive
          ? 'border-primary bg-primary/10 text-primary'
          : 'border-transparent bg-muted/50 text-muted-foreground hover:bg-muted hover:text-foreground',
        colorClass
      )}
    >
      {isActive && <Check className="h-3 w-3" />}
      {label}
    </button>
  );
}

function LevelSelector({ value, onChange }: { value: ReportLevel; onChange: (value: ReportLevel) => void }) {
  return (
    <div className="inline-flex w-full rounded-xl border border-border bg-muted p-1 font-bold sm:w-auto" role="radiogroup" aria-label="Report level">
      <button
        type="button"
        role="radio"
        aria-checked={value === 'ops'}
        onClick={() => onChange('ops')}
        className={`flex-1 rounded-lg px-4 py-2 text-[11px] uppercase tracking-wider transition-all sm:flex-none ${
          value === 'ops' ? 'bg-card text-primary shadow-sm' : 'text-muted-foreground hover:text-foreground'
        }`}
      >
        Ops Reports
      </button>
      <button
        type="button"
        role="radio"
        aria-checked={value === 'executive'}
        onClick={() => onChange('executive')}
        className={`flex-1 rounded-lg px-4 py-2 text-[11px] uppercase tracking-wider transition-all sm:flex-none ${
          value === 'executive' ? 'bg-card text-primary shadow-sm' : 'text-muted-foreground hover:text-foreground'
        }`}
      >
        Executive
      </button>
    </div>
  );
}

function StatCard({ label, value, icon: Icon }: { label: string; value: number; icon: ElementType }) {
  return (
    <article className="group rounded-2xl border border-border bg-card p-5 transition-all hover:shadow-md">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">{label}</p>
          <p className="mt-1 text-2xl font-bold tracking-tight text-foreground">{value}</p>
        </div>
        <div className="rounded-xl bg-tertiary p-2.5 text-tertiary-foreground">
          <Icon className="h-5 w-5" />
        </div>
      </div>
    </article>
  );
}

function ReportCards({ reports, onDownload }: { reports: ReportRecord[]; onDownload: (report: ReportRecord) => void }) {
  return (
    <div className="grid grid-cols-1 gap-4 md:hidden">
      {reports.map((report) => (
        <article key={report.id} className="rounded-2xl border border-border bg-card p-5 shadow-sm transition-transform active:scale-[0.99]">
          <div className="mb-3 flex items-start justify-between gap-3 border-b border-border pb-3">
            <div>
              <p className="text-sm font-bold text-foreground">{report.name}</p>
              <p className="text-[10px] font-bold uppercase text-muted-foreground">{report.id}</p>
            </div>
            <span className={`rounded-lg border px-2 py-1 text-[10px] font-black uppercase tracking-tight ${STATUS_STYLE[report.status]}`}>
              {report.status}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-y-3 text-xs">
            <div className="space-y-0.5">
              <p className="text-[10px] font-bold uppercase text-muted-foreground">Type</p>
              <p className="font-semibold text-foreground">{TYPE_LABEL[report.type]}</p>
            </div>
            <div className="space-y-0.5 text-right">
              <p className="text-[10px] font-bold uppercase text-muted-foreground">Period</p>
              <p className="font-semibold text-foreground">{report.periodLabel}</p>
            </div>
            <div className="space-y-0.5">
              <p className="text-[10px] font-bold uppercase text-muted-foreground">Data</p>
              <p className="font-semibold text-foreground">{report.rows} rows</p>
            </div>
            <div className="space-y-0.5 text-right">
              <p className="text-[10px] font-bold uppercase text-muted-foreground">Size</p>
              <p className="font-semibold text-foreground">{report.fileSizeKb} KB</p>
            </div>
          </div>
          <Button
            size="sm"
            variant="secondary"
            className="mt-4 h-10 w-full rounded-xl font-bold"
            disabled={report.status !== 'ready'}
            onClick={() => onDownload(report)}
          >
            <ArrowDownToLine className="mr-2 h-4 w-4" />
            Download CSV
          </Button>
        </article>
      ))}
    </div>
  );
}

function ReportTable({ reports, onDownload }: { reports: ReportRecord[]; onDownload: (report: ReportRecord) => void }) {
  return (
    <div className="hidden overflow-hidden rounded-2xl border border-border bg-card shadow-sm md:block">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[900px]">
          <thead>
            <tr className="border-b border-border bg-muted/50 text-left text-[10px] font-black uppercase tracking-widest text-muted-foreground">
              <th className="px-6 py-4">Report Details</th>
              <th className="px-6 py-4">Type</th>
              <th className="px-6 py-4">Reporting Period</th>
              <th className="px-6 py-4">Generated At</th>
              <th className="px-6 py-4">Data Rows</th>
              <th className="px-6 py-4">Status</th>
              <th className="px-6 py-4 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/50">
            {reports.map((report) => (
              <tr key={report.id} className="group transition-colors hover:bg-accent/50">
                <td className="px-6 py-4">
                  <p className="text-sm font-bold text-foreground">{report.name}</p>
                  <p className="text-[10px] font-medium uppercase text-muted-foreground">{report.id}</p>
                </td>
                <td className="px-6 py-4 text-sm font-medium text-foreground">{TYPE_LABEL[report.type]}</td>
                <td className="px-6 py-4 text-sm font-medium text-foreground">{report.periodLabel}</td>
                <td className="px-6 py-4 text-sm text-muted-foreground">{new Date(report.generatedAtIso).toLocaleString()}</td>
                <td className="px-6 py-4 text-sm font-medium text-foreground">{report.rows.toLocaleString()}</td>
                <td className="px-6 py-4">
                  <span className={`rounded-lg border px-2.5 py-1 text-[10px] font-black uppercase tracking-tight ${STATUS_STYLE[report.status]}`}>
                    {report.status}
                  </span>
                </td>
                <td className="px-6 py-4 text-right">
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-9 rounded-lg border-border font-bold text-foreground transition-all hover:bg-tertiary"
                    disabled={report.status !== 'ready'}
                    onClick={() => onDownload(report)}
                  >
                    <ArrowDownToLine className="mr-2 h-4 w-4" />
                    Download
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function ReportsPageContent() {
  const [filters, setFilters] = useState<ReportFilters>({
    search: '',
    type: 'all',
    status: 'all',
    level: 'ops',
  });
  const { data: reports = [], isLoading, isError } = useReports();

  const filteredReports = useMemo(() => filterReports(reports, filters), [reports, filters]);
  const stats = useMemo(() => getReportStats(filteredReports), [filteredReports]);

  const activeFiltersCount = useMemo(() => {
    let count = 0;
    if (filters.type !== 'all') count++;
    if (filters.status !== 'all') count++;
    if (filters.search) count++;
    return count;
  }, [filters]);

  const handleDownload = async (record: ReportRecord) => {
    if (record.status !== 'ready') return;

    try {
      const blob = await reportsService.downloadReport(record.type);
      const text = await blob.text();
      saveCsv(`${record.id.toLowerCase()}.csv`, text || createReportCsv(record));
    } catch {
      saveCsv(`${record.id.toLowerCase()}.csv`, createReportCsv(record));
    }
  };

  const clearFilter = (key: 'type' | 'status' | 'search') => {
    if (key === 'search') {
      setFilters(prev => ({ ...prev, search: '' }));
    } else {
      setFilters(prev => ({ ...prev, [key]: 'all' }));
    }
  };

  return (
    <PlanFeatureGate feature="advancedReports" fallback={
      <div className="mx-auto max-w-lg py-20 text-center">
        <BarChart3 className="mx-auto h-12 w-12 text-muted-foreground/40" />
        <h2 className="mt-4 text-xl font-bold">Not Available</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Advanced reports are not available on your current plan. Upgrade to enable this feature.
        </p>
      </div>
    }>
    <section className="mx-auto max-w-[1400px] space-y-6 pb-10">
      <header className="flex flex-col gap-6 px-1 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-2">
          <p className="inline-flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.3em] text-primary">Insight Engine</p>
          <h1 className="text-3xl font-black tracking-tight text-foreground sm:text-4xl">Reports Center</h1>
          <p className="max-w-xl text-sm font-medium text-muted-foreground">
            {filters.level === 'ops'
              ? 'Operational analytics for day-to-day order and inventory flow.'
              : 'High-level financial and performance reports for executive decision making.'}
          </p>
        </div>
        <LevelSelector value={filters.level} onChange={(level) => setFilters((prev) => ({ ...prev, level }))} />
      </header>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total Reports" value={stats.total} icon={FileBarChart2} />
        <StatCard label="Ready" value={stats.ready} icon={ArrowDownToLine} />
        <StatCard label="Processing" value={stats.processing} icon={FileClock} />
        <StatCard label="Failed" value={stats.failed} icon={ChartPie} />
      </div>

      <div className="space-y-6 rounded-2xl border border-border bg-card p-5 shadow-sm">
        {/* Filter Chips Row */}
        <div className="flex flex-col gap-4">
          {/* Type Filter Chips */}
          <div className="space-y-2">
            <span className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Category</span>
            <div className="flex flex-wrap gap-2">
              {TYPE_OPTIONS.map((option) => (
                <FilterChip
                  key={option.value}
                  label={option.label}
                  isActive={filters.type === option.value}
                  onClick={() => setFilters((prev) => ({ ...prev, type: option.value }))}
                />
              ))}
            </div>
          </div>

          {/* Status Filter Chips */}
          <div className="space-y-2">
            <span className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Status</span>
            <div className="flex flex-wrap gap-2">
              {STATUS_OPTIONS.map((option) => (
                <FilterChip
                  key={option.value}
                  label={option.label}
                  isActive={filters.status === option.value}
                  onClick={() => setFilters((prev) => ({ ...prev, status: option.value }))}
                />
              ))}
            </div>
          </div>
        </div>

        {/* Search and Actions */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-12 pt-4 border-t border-border">
          <div className="space-y-1.5 xl:col-span-5">
            <span className="ml-1 text-[10px] font-black uppercase tracking-widest text-muted-foreground">Search Database</span>
            <div className="relative">
              <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                value={filters.search}
                onChange={(event) => setFilters((prev) => ({ ...prev, search: event.target.value }))}
                placeholder="ID, name, or time period..."
                aria-label="Search reports"
                className="h-12 w-full rounded-xl border border-border bg-background pl-10 pr-10 text-sm font-medium outline-none transition-all focus:ring-2 focus:ring-primary/20"
              />
              {filters.search && (
                <button
                  onClick={() => clearFilter('search')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>

          <div className="flex items-end gap-2 xl:col-span-5">
            {activeFiltersCount > 0 && (
              <div className="flex flex-wrap gap-2">
                {filters.type !== 'all' && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-3 py-1 text-[10px] font-black uppercase text-primary">
                    {TYPE_OPTIONS.find(o => o.value === filters.type)?.label}
                    <button onClick={() => clearFilter('type')} className="hover:opacity-70">
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                )}
                {filters.status !== 'all' && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-3 py-1 text-[10px] font-black uppercase text-primary">
                    {STATUS_OPTIONS.find(o => o.value === filters.status)?.label}
                    <button onClick={() => clearFilter('status')} className="hover:opacity-70">
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                )}
              </div>
            )}
          </div>

          <div className="flex flex-col justify-end xl:col-span-2">
            <Button
              variant="outline"
              className="h-12 w-full gap-2 rounded-xl border-dashed border-border font-bold text-muted-foreground transition-all hover:border-primary hover:text-primary"
              onClick={() => setFilters((prev) => ({ ...prev, search: '', type: 'all', status: 'all' }))}
            >
              <RotateCcw className="h-4 w-4" /> Reset
            </Button>
          </div>
        </div>

        <div className="pt-2">
          {isLoading ? (
            <div className="py-12 text-center text-sm font-medium text-muted-foreground">Loading reports...</div>
          ) : isError ? (
            <div className="py-12 text-center text-sm font-medium text-destructive">Unable to load reports.</div>
          ) : (
            <>
              <ReportCards reports={filteredReports} onDownload={handleDownload} />
              <ReportTable reports={filteredReports} onDownload={handleDownload} />

              {filteredReports.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 text-center">
                  <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-muted text-muted-foreground">
                    <Search className="h-8 w-8" />
                  </div>
                  <p className="font-bold text-foreground">No reports found</p>
                  <p className="text-sm text-muted-foreground">Adjust your filters to see more results.</p>
                </div>
              ) : null}
            </>
          )}
        </div>
      </div>
    </section>
    </PlanFeatureGate>
  );
}
