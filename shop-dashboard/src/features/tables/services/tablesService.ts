'use client';

import api from '@/src/lib/apiService';
import type { ShopTable, TableListResponse, TableFormData, BulkTableInput } from '../types';

export const tablesService = {
  async listTables(params?: {
    status?: string;
    section?: string;
    page?: number;
    limit?: number;
  }): Promise<TableListResponse> {
    const searchParams = new URLSearchParams();
    if (params?.status) searchParams.set('status', params.status);
    if (params?.section) searchParams.set('section', params.section);
    if (params?.page) searchParams.set('page', String(params.page));
    if (params?.limit) searchParams.set('limit', String(params.limit));
    const qs = searchParams.toString();
    return api.get<TableListResponse>(`/tables${qs ? `?${qs}` : ''}`);
  },

  async createTable(data: TableFormData): Promise<ShopTable> {
    return api.post<ShopTable>('/tables', data);
  },

  async bulkCreateTables(data: BulkTableInput): Promise<ShopTable[]> {
    return api.post<ShopTable[]>('/tables/bulk', data);
  },

  async getTable(tableId: string): Promise<ShopTable> {
    return api.get<ShopTable>(`/tables/${tableId}`);
  },

  async updateTable(tableId: string, data: Partial<TableFormData & { isActive: boolean }>): Promise<ShopTable> {
    return api.patch<ShopTable>(`/tables/${tableId}`, data);
  },

  async updateTableStatus(tableId: string, status: string): Promise<ShopTable> {
    return api.patch<ShopTable>(`/tables/${tableId}/status`, { status });
  },

  async deleteTable(tableId: string): Promise<void> {
    return api.delete<void>(`/tables/${tableId}`);
  },
};
