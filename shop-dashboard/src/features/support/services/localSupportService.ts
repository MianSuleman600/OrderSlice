'use client';

import type { SupportTicket } from '../types';

export interface CreateSupportTicketPayload {
  subject: string;
  description: string;
  category: 'order_issue' | 'payment_issue' | 'technical' | 'account' | 'other';
  priority: 'low' | 'medium' | 'high';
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

const STORAGE_KEY = 'orderslice:support-tickets';

const seedTickets: SupportTicket[] = [
  {
    id: 'SUP-DEMO-1',
    shopId: 'seed',
    subject: 'Order not delivered',
    description: 'Customer reports order has not been delivered.',
    category: 'order_issue',
    priority: 'high',
    status: 'open',
    responseCount: 0,
    createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
    updatedAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
  },
  {
    id: 'SUP-DEMO-2',
    shopId: 'seed',
    subject: 'Payment declined',
    description: 'Card payment was declined for no reason.',
    category: 'payment_issue',
    priority: 'medium',
    status: 'in_progress',
    responseCount: 1,
    lastResponseAt: new Date(Date.now() - 30 * 60 * 1000).toISOString(),
    createdAt: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
    updatedAt: new Date(Date.now() - 30 * 60 * 1000).toISOString(),
  },
];

const getStoredTickets = (): SupportTicket[] => {
  if (typeof window === 'undefined') return [];

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const saveStoredTickets = (tickets: SupportTicket[]) => {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(tickets));
};

const getTicketsForShop = (shopId: string): SupportTicket[] => {
  const stored = getStoredTickets().filter((ticket) => ticket.shopId === shopId);
  const seeded = seedTickets.map((ticket) => ({ ...ticket, shopId }));
  const byId = new Map<string, SupportTicket>();

  for (const ticket of seeded) byId.set(ticket.id, ticket);
  for (const ticket of stored) byId.set(ticket.id, ticket);

  return Array.from(byId.values()).sort(
    (left, right) => new Date(right.updatedAt).getTime() - new Date(left.updatedAt).getTime(),
  );
};

const findTicket = (shopId: string, ticketId: string): SupportTicket => {
  const ticket = getTicketsForShop(shopId).find((row) => row.id === ticketId);
  if (!ticket) throw new Error('Ticket not found');
  return ticket;
};

export const localSupportService = {
  async listTickets(
    shopId: string,
    options?: {
      page?: number;
      limit?: number;
      status?: string;
      priority?: string;
      category?: string;
    },
  ): Promise<SupportTicketResponse> {
    const page = options?.page ?? 1;
    const limit = options?.limit ?? 10;
    const skip = (page - 1) * limit;

    let filtered = getTicketsForShop(shopId);
    if (options?.status) filtered = filtered.filter((ticket) => ticket.status === options.status);
    if (options?.priority) filtered = filtered.filter((ticket) => ticket.priority === options.priority);
    if (options?.category) filtered = filtered.filter((ticket) => ticket.category === options.category);

    return {
      tickets: filtered.slice(skip, skip + limit),
      total: filtered.length,
      page,
      limit,
    };
  },

  async getTicket(shopId: string, ticketId: string): Promise<SupportTicket> {
    return findTicket(shopId, ticketId);
  },

  async createTicket(shopId: string, payload: CreateSupportTicketPayload): Promise<SupportTicket> {
    const now = new Date().toISOString();
    const ticket: SupportTicket = {
      id: `SUP-${Date.now()}`,
      shopId,
      subject: payload.subject,
      description: payload.description,
      category: payload.category,
      priority: payload.priority,
      status: 'open',
      responseCount: 0,
      createdAt: now,
      updatedAt: now,
    };

    saveStoredTickets([ticket, ...getStoredTickets()]);
    return ticket;
  },

  async updateTicket(
    shopId: string,
    ticketId: string,
    payload: UpdateSupportTicketPayload,
  ): Promise<SupportTicket> {
    const stored = getStoredTickets();
    const current = findTicket(shopId, ticketId);
    const updated: SupportTicket = {
      ...current,
      status: payload.status ?? current.status,
      responseCount: payload.response ? current.responseCount + 1 : current.responseCount,
      updatedAt: new Date().toISOString(),
    };

    saveStoredTickets([
      updated,
      ...stored.filter((ticket) => !(ticket.id === ticketId && ticket.shopId === shopId)),
    ]);

    return updated;
  },

  async closeTicket(shopId: string, ticketId: string): Promise<SupportTicket> {
    return localSupportService.updateTicket(shopId, ticketId, { status: 'closed' });
  },
};
