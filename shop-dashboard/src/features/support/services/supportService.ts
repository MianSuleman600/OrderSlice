'use client';

import apiService from '@/src/lib/apiService';
import type { SupportTicket } from '../types';

export interface CreateSupportTicketPayload {
  subject: string;
  description: string;
  category: 'order_issue' | 'payment_issue' | 'technical' | 'account' | 'other';
  priority: 'low' | 'medium' | 'high';
  relatedOrderId?: string;
  attachmentUrls?: string[];
}

export interface UpdateSupportTicketPayload {
  status?: 'open' | 'in_progress' | 'resolved' | 'closed';
  response?: string;
  notes?: string;
}

export interface SupportTicketResponse {
  tickets: SupportTicket[];
  total: number;
  page: number;
  limit: number;
}

const mapApiTicket = (ticket: SupportTicket): SupportTicket => ticket;

export const supportService = {
  async listTickets(
    _shopId: string,
    options?: {
      page?: number;
      limit?: number;
      status?: string;
      priority?: string;
      category?: string;
    },
  ): Promise<SupportTicketResponse> {
    const params = new URLSearchParams();
    if (options?.page) params.set('page', String(options.page));
    if (options?.limit) params.set('limit', String(options.limit));
    if (options?.status) params.set('status', options.status);

    const res = await apiService.get<SupportTicketResponse>(
      `/api/v1/support?${params.toString()}`,
    );
    return res;
  },

  async getTicket(_shopId: string, ticketId: string): Promise<SupportTicket> {
    const res = await apiService.get<SupportTicket>(
      `/api/v1/support/${ticketId}`,
    );
    return res;
  },

  async createTicket(_shopId: string, payload: CreateSupportTicketPayload): Promise<SupportTicket> {
    const res = await apiService.post<SupportTicket>(
      '/api/v1/support',
      payload,
    );
    return res;
  },

  async updateTicket(
    _shopId: string,
    ticketId: string,
    payload: UpdateSupportTicketPayload,
  ): Promise<SupportTicket> {
    const res = await apiService.patch<SupportTicket>(
      `/api/v1/support/${ticketId}`,
      payload,
    );
    return res;
  },

  async closeTicket(_shopId: string, ticketId: string): Promise<SupportTicket> {
    return supportService.updateTicket(_shopId, ticketId, { status: 'closed' });
  },
};
