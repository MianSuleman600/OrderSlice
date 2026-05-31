// src/features/home/services/dashboardService.ts
import { MetricsApiResponse, GraphApiResponse, AlertsApiResponse, MetricsSchema, GraphSchema, AlertsSchema } from '../schemas/dashboardSchemas';
import { z } from 'zod';
const API_BASE = '/api/dashboard';


class DashboardService {
  private socket: WebSocket | null = null;
  private callbacks: {
    onNewOrder?: () => void;
    onStockWarning?: () => void;
    onStatusChange?: () => void;
  } = {};

  // ✅ ZOD VALIDATION - Returns validated data or throws
  async getMetrics(): Promise<z.infer<typeof MetricsSchema>> {
    const response = await fetch(`${API_BASE}/metrics`, {
      credentials: 'include',
      cache: 'no-store',
    });
    
    if (!response.ok) throw new Error('Failed to fetch metrics');
    
    const apiResponse = MetricsApiResponse.parse(await response.json());
    return MetricsSchema.parse(apiResponse.data); // ✅ Type-safe validated data
  }

  async getDailyGraph(): Promise<z.infer<typeof GraphSchema>> {
    const response = await fetch(`${API_BASE}/graph`, {
      credentials: 'include',
      cache: 'default',
    });
    
    if (!response.ok) throw new Error('Failed to fetch graph data');
    
    const apiResponse = GraphApiResponse.parse(await response.json());
    return GraphSchema.parse(apiResponse.data);
  }

  async getAlerts(): Promise<z.infer<typeof AlertsSchema>> {
    const response = await fetch(`${API_BASE}/alerts`, {
      credentials: 'include',
    });
    
    if (!response.ok) throw new Error('Failed to fetch alerts');
    
    const apiResponse = AlertsApiResponse.parse(await response.json());
    return AlertsSchema.parse(apiResponse.data);
  }

  connectWebSocket(callbacks: {
    onNewOrder: () => void;
    onStockWarning: () => void;
    onStatusChange: () => void;
  }) {
    this.callbacks = callbacks;
    if (this.socket?.readyState === WebSocket.OPEN) return;

    this.socket = new WebSocket(`${location.origin.replace('http', 'ws')}/ws/dashboard`);

    this.socket.onopen = () => console.log('✅ WebSocket connected');
    this.socket.onmessage = (event) => {
      const data = JSON.parse(event.data);
      switch (data.type) {
        case 'new_order': this.callbacks.onNewOrder?.(); break;
        case 'stock_warning': this.callbacks.onStockWarning?.(); break;
        case 'status_change': this.callbacks.onStatusChange?.(); break;
      }
    };
    this.socket.onclose = () => setTimeout(() => this.connectWebSocket(callbacks), 3000);
  }

  disconnectWebSocket() {
    this.socket?.close();
  }
}

export const dashboardService = new DashboardService();
