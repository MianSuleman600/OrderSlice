import { ReportFilters, ReportRecord, ReportStatus, ReportType } from '@/src/features/reports/types';

export function filterReports(records: ReportRecord[], filters: ReportFilters) {
  const search = filters.search.trim().toLowerCase();

  return records.filter((record) => {
    if (record.level !== filters.level) return false;
    if (filters.status !== 'all' && filters.status !== record.status) return false;
    if (filters.type !== 'all' && filters.type !== record.type) return false;
    if (!search) return true;

    return (
      record.id.toLowerCase().includes(search) ||
      record.name.toLowerCase().includes(search) ||
      record.periodLabel.toLowerCase().includes(search)
    );
  });
}

export function getReportStats(records: ReportRecord[]) {
  const byStatus = records.reduce<Record<ReportStatus, number>>(
    (acc, item) => {
      acc[item.status] += 1;
      return acc;
    },
    { ready: 0, empty: 0 }
  );

  const byType = records.reduce<Record<ReportType, number>>(
    (acc, item) => {
      acc[item.type] += 1;
      return acc;
    },
    { sales: 0, inventory: 0, orders: 0, payments: 0 }
  );

  const totalRows = records.reduce((sum, item) => sum + item.rows, 0);

  return {
    total: records.length,
    ready: byStatus.ready,
    empty: byStatus.empty,
    totalRows,
    byType,
  };
}
