// features/orders/api/cartApi.ts
// API service for customer cart operations (authenticated)
// Backend controller responses:
//   getCart:    { success, data: { cart } }
//   addItem:   { success, data: { item } }
//   updateItem:{ success, data: { item } }
//   removeItem:{ success, message }
//   clearCart:  { success, message }

import apiClient from '@/lib/apiClient';
import type { Cart, CartItem, AddCartItemPayload } from '../types';

export const cartApi = {
  getCart: async (): Promise<Cart | null> => {
    try {
      const res = await apiClient.get<{ success: boolean; data: { cart: Cart | null } }>('/cart');
      return res.data.data.cart;
    } catch (err: unknown) {
      const status = (err as { response?: { status?: number } }).response?.status;
      if (status === 404) return null;
      throw err;
    }
  },

  // Sends identifiers + quantity only. The server prices everything and returns
  // the authoritative CartItem (unitPrice, name, sizeName, selectedModifiers).
  // Never send unitPrice/name/sizeName from the client.
  addItem: async (data: AddCartItemPayload): Promise<CartItem> => {
    const res = await apiClient.post<{ success: boolean; data: { item: CartItem } }>('/cart/items', data);
    return res.data.data.item;
  },

  updateItem: async (itemId: string, quantity: number): Promise<CartItem | null> => {
    const res = await apiClient.patch<{ success: boolean; data: { item: CartItem | null } }>(`/cart/items/${itemId}`, { quantity });
    return res.data.data.item;
  },

  removeItem: async (itemId: string): Promise<void> => {
    await apiClient.delete(`/cart/items/${itemId}`);
  },

  clearCart: async (): Promise<void> => {
    await apiClient.delete('/cart');
  },
};
