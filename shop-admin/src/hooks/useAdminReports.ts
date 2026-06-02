'use client';

import { useQuery } from '@tanstack/react-query';
import { apiGet, adminApi } from '@/lib/api';
import type { AdminReportRecord, AdminReportStatus } from '@/types/api';
import { DOWNLOAD_TYPE_BY_ID as downloadTypeMap } from '@/types/api';
// downloadTypeMap is used to resolve download types from report IDs

export type { AdminReportRecord, AdminReportStatus };

export function useAdminReports(shopId?: string) {
  return useQuery<AdminReportRecord[]>({
    queryKey: ['admin-reports', shopId],
    queryFn: async () => {
      const reports = await apiGet<Omit<AdminReportRecord, 'downloadType'>[]>('/reports', shopId ? { shopId } : undefined);
      return reports.map((report) => ({
        ...report,
        downloadType: downloadTypeMap[report.id] ?? 'orders',
      }));
    },
    staleTime: 5 * 60 * 1000,
  });
}

export async function downloadReport(downloadType: 'shops' | 'leads' | 'orders' | 'finance' | 'subscriptions', shopId?: string) {
  const response = await adminApi.get(`/reports/${downloadType}/download`, {
    params: shopId ? { shopId } : undefined,
    responseType: 'blob',
  });

  const blob = new Blob([response.data], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${downloadType}-report.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
