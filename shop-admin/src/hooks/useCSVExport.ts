'use client';

import axios from 'axios';
import { adminApi, extractApiError } from '@/lib/api';
import toast from 'react-hot-toast';

export function useCSVExport() {
  const exportCSV = async (endpoint: string, filename: string, params?: Record<string, unknown>) => {
    try {
      const response = await adminApi.get(endpoint, {
        params,
        responseType: 'blob',
      });

      const blob = new Blob([response.data], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      toast.success(`${filename} downloaded`);
    } catch (error) {
      toast.error(extractApiError(error));
    }
  };

  return { exportCSV };
}
