import apiClient from '@/lib/apiClient';
import type { ReportRecord } from '@/src/features/reports/types';

export const reportsService = {
  async listReports(): Promise<ReportRecord[]> {
    const response = await apiClient.get('/reports');
    return response.data.data as ReportRecord[];
  },

  async downloadReport(reportType: ReportRecord['type']): Promise<Blob> {
    const response = await apiClient.get(`/reports/${reportType}/download`, {
      responseType: 'blob',
    });
    return response.data as Blob;
  },
};
