import apiClient from '@/lib/apiClient';

export type CustomerTable = {
  id: string;
  tableNumber: string;
  capacity: number;
  section: string;
  status: string;
};

export type AvailableTablesQuery = {
  section?: string;
  capacity?: number;
};

export const tablesApi = {
  getAvailableTables: async (shopId: string, params?: AvailableTablesQuery): Promise<CustomerTable[]> => {
    const res = await apiClient.get<{ success: boolean; data: CustomerTable[] }>(
      `/shops/${shopId}/tables`,
      { params },
    );
    return res.data.data;
  },
};
