const API_BASE = '/api/dashboard';

export interface ShopStatusData {
  isOpen: boolean;
  isBusy: boolean;
  pendingOrders: number;
  lastUpdated: string;
}

interface TogglePayload {
  status: 'OPEN' | 'CLOSED' | 'BUSY';
}

export const shopStatusService = {
  getStatus: async (): Promise<ShopStatusData> => {
    const response = await fetch(`${API_BASE}/status`, {
      method: 'GET',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ message: 'Network error' }));
      throw new Error(error.message || 'Failed to fetch shop status');
    }

    return response.json();
  },

  updateStatus: async (status: TogglePayload['status']): Promise<ShopStatusData> => {
    const response = await fetch(`${API_BASE}/status`, {
      method: 'PATCH',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ message: 'Network error' }));
      if (error.code === 'PENDING_ORDERS') {
        throw new Error('Cannot close shop with pending orders. Complete orders first.');
      }
      throw new Error(error.message || 'Failed to update shop status');
    }

    return response.json();
  },
};
