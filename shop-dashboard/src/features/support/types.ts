export type SupportStatus = 'open' | 'in_progress' | 'resolved' | 'closed';
export type SupportCategory = 'order_issue' | 'payment_issue' | 'technical' | 'account' | 'other';
export type SupportPriority = 'low' | 'medium' | 'high';

export interface SupportTicket {
  id: string;
  shopId?: string;
  shopName?: string;
  subject: string;
  description: string;
  category: SupportCategory;
  priority: SupportPriority;
  status: SupportStatus;
  responseCount: number;
  lastResponseAt?: string;
  relatedOrderId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateSupportTicketInput {
  subject: string;
  description: string;
  category: SupportCategory;
  priority?: SupportPriority;
  relatedOrderId?: string;
}
