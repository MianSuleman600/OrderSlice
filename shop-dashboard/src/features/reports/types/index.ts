export type ReportType = 'sales' | 'inventory' | 'orders' | 'payments';
export type ReportStatus = 'ready' | 'processing' | 'failed';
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
  fileSizeKb: number;
}

export interface ReportFilters {
  search: string;
  type: 'all' | ReportType;
  status: 'all' | ReportStatus;
  level: ReportLevel;
}
