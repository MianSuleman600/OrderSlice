import api from '@/src/lib/apiService';
import type { Deal, CreateDealData, UpdateDealData } from '@/src/features/deals/types';

export const dealsService = {
  list: () => api.get<Deal[]>('/deals'),

  getById: (dealId: string) => api.get<Deal>(`/deals/${dealId}`),

  create: (data: CreateDealData) => api.post<Deal>('/deals', data),

  update: (dealId: string, data: UpdateDealData) => api.patch<Deal>(`/deals/${dealId}`, data),

  delete: (dealId: string) => api.delete(`/deals/${dealId}`),

  getActive: () => api.get<Deal[]>('/deals/active'),
};