// features/profile/api/addressApi.ts
// API service for customer address operations (authenticated)
// Backend controller responses:
//   listAddresses:  { success, data: { addresses } }
//   createAddress:  { success, data: { address } }
//   updateAddress:  { success, data: { address } }
//   deleteAddress:  { success, message }

import apiClient from '@/lib/apiClient';
import type { CustomerAddress } from '@/features/orders/types';
import type { CreateAddressPayload, UpdateAddressPayload } from '../types';

export const addressApi = {
  list: async (): Promise<CustomerAddress[]> => {
    const res = await apiClient.get<{ success: boolean; data: { addresses: CustomerAddress[] } }>('/addresses');
    return res.data.data.addresses;
  },

  create: async (data: CreateAddressPayload): Promise<CustomerAddress> => {
    const res = await apiClient.post<{ success: boolean; data: { address: CustomerAddress } }>('/addresses', data);
    return res.data.data.address;
  },

  update: async (addressId: string, data: UpdateAddressPayload): Promise<CustomerAddress> => {
    const res = await apiClient.patch<{ success: boolean; data: { address: CustomerAddress } }>(`/addresses/${addressId}`, data);
    return res.data.data.address;
  },

  remove: async (addressId: string): Promise<void> => {
    await apiClient.delete(`/addresses/${addressId}`);
  },
};
