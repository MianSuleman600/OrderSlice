/**
 * Support Ticket Types
 */

export type SupportTicketStatus = 'open' | 'in_progress' | 'resolved' | 'closed';
export type SupportTicketCategory =
  | 'order_issue'
  | 'payment_issue'
  | 'technical'
  | 'account'
  | 'other';
export type SupportTicketPriority = 'low' | 'medium' | 'high';

export interface SupportTicket {
  id: string;
  shopId: string;
  subject: string;
  description: string;
  category: SupportTicketCategory;
  priority: SupportTicketPriority;
  status: SupportTicketStatus;
  responseCount: number;
  lastResponseAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SupportTicketMessage {
  id: string;
  ticketId: string;
  content: string;
  senderRole: 'shop' | 'support';
  senderName?: string;
  attachmentUrls?: string[];
  createdAt: string;
}

export interface CreateSupportTicketInput {
  subject: string;
  description: string;
  category: SupportTicketCategory;
  priority?: SupportTicketPriority;
  attachmentUrls?: string[];
}
