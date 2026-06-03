export type ReportType = 'sales' | 'inventory' | 'orders' | 'payments';
// Reports are generated live on download: 'ready' (has rows) or 'empty' (no rows yet).
export type ReportStatus = 'ready' | 'empty';
export type ReportLevel = 'ops' | 'executive';

export interface ReportRecord {
  id: string;
  name: string;
  type: ReportType;
  level: ReportLevel;
  status: ReportStatus;
  generatedAtIso: string;
  periodLabel: string;
  rows: number;
}

export interface ReportFilters {
  search: string;
  type: 'all' | ReportType;
  status: 'all' | ReportStatus;
  level: ReportLevel;
}
