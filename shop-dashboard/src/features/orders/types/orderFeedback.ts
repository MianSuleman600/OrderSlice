export type OrderFeedbackKind = 'customer-comment' | 'shop-comment';

export interface OrderFeedbackEntry {
  id: string;
  orderId: string;
  author: string;
  message: string;
  kind: OrderFeedbackKind;
  parentId?: string;
  createdAt: string;
}

export interface CreateOrderFeedbackInput {
  orderId: string;
  author: string;
  message: string;
  kind: OrderFeedbackKind;
  parentId?: string;
}