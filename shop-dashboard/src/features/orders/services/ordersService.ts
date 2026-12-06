import apiClient from '@/lib/apiClient';
import type { Order, OrderStatus } from '../schemas/orderSchemas';

type BackendOrderItem = {
  id: string;
  menuItemId: string;
  variantId?: string | null;
  name: string;
  sizeName?: string | null;
  quantity: number;
  unitPrice: number | string;
  subtotal: number | string;
  notes?: string | null;
};

type BackendTransaction = {
  id: string;
  provider: string;
  status: string;
  transactionId?: string | null;
  amount: number;
};

type BackendOrder = {
  id: string;
  shopId: string;
  status: string;
  orderType: string;
  paymentType?: string | null;
  totalAmount: number | string;
  taxAmount?: number | string | null;
  deliveryFee?: number | string | null;
  notes?: string | null;
  tableNumber?: string | null;
  createdAt: string;
  updatedAt: string;
  checkoutPhone?: string | null;
  recipientPhone?: string | null;
  deliveryAddressText?: string | null;
  deliveryLandmark?: string | null;
  needsShopConfirmation?: boolean;
  isCustomerNoShow?: boolean;
  items: BackendOrderItem[];
  customer?: {
    profile?: {
      fullName?: string | null;
      phone?: string | null;
      user?: { email?: string | null } | null;
    } | null;
  } | null;
  address?: {
    addressLine1: string;
    addressLine2?: string | null;
    city: string;
  } | null;
  paymentTransactions?: BackendTransaction[];
};

const toNumber = (value: unknown): number => {
  if (typeof value === 'number') return value;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

const normalizeOrderType = (value: string): Order['orderType'] => {
  if (value === 'dine_in') return 'dine-in';
  if (value === 'takeaway' || value === 'delivery' || value === 'online') return value;
  return 'online';
};

const normalizePaymentType = (value?: string | null): string => {
  if (!value) return 'cash';
  return value;
};

const normalizePaymentStatus = (order: BackendOrder): Order['paymentStatus'] => {
  if (order.paymentType === 'cash') return 'unpaid';
  const txn = order.paymentTransactions?.[0];
  if (!txn) return 'unpaid';
  if (txn.status === 'succeeded' || txn.status === 'completed' || txn.status === 'confirmed') return 'paid';
  if (txn.status === 'failed') return 'unpaid';
  return 'unpaid';
};

const buildDeliveryAddress = (order: BackendOrder): string | undefined => {
  if (order.deliveryAddressText) return [order.deliveryAddressText, order.deliveryLandmark].filter(Boolean).join(' · ');
  if (order.address) {
    return [order.address.addressLine1, order.address.addressLine2, order.address.city]
      .filter(Boolean)
      .join(', ');
  }

  if (order.tableNumber) return `Table ${order.tableNumber}`;
  return undefined;
};

export const normalizeBackendOrder = (order: BackendOrder): Order => {
  const createdAt = new Date(order.createdAt);

  return {
    id: order.id,
    shopId: order.shopId,
    customerName: order.customer?.profile?.fullName?.trim() || 'Guest customer',
    customerPhone: order.checkoutPhone || order.customer?.profile?.phone || undefined,
    recipientPhone: order.recipientPhone || undefined,
    needsShopConfirmation: order.status === 'new' && order.needsShopConfirmation,
    isCustomerNoShow: order.isCustomerNoShow,
    customerEmail: order.customer?.profile?.user?.email?.endsWith('@guest.orderslice.invalid') ? undefined : order.customer?.profile?.user?.email || undefined,
    deliveryAddress: buildDeliveryAddress(order),
    tableNumber: order.tableNumber || undefined,
    status: (order.status as OrderStatus) ?? 'new',
    orderType: normalizeOrderType(order.orderType),
    items: order.items.map((item) => ({
      id: item.id,
      name: item.name,
      quantity: item.quantity,
      price: toNumber(item.unitPrice),
      variation: item.sizeName || undefined,
      menuItemId: item.menuItemId,
      variantKey: item.variantId || undefined,
      notes: item.notes || undefined,
    })),
    subtotal: order.items.reduce((sum, item) => sum + toNumber(item.subtotal), 0),
    tax: toNumber(order.taxAmount),
    deliveryFee: toNumber(order.deliveryFee),
    discount: 0,
    amount: toNumber(order.totalAmount),
    paymentType: normalizePaymentType(order.paymentType),
    paymentStatus: normalizePaymentStatus(order),
    date: createdAt.toLocaleDateString(),
    time: createdAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
    notes: order.notes || undefined,
  };
};

const unwrap = <T>(payload: unknown): T => {
  if (payload && typeof payload === 'object' && 'data' in (payload as Record<string, unknown>)) {
    return (payload as { data: T }).data;
  }
  return payload as T;
};

export const ordersService = {
  async getOrders(params?: {
    status?: string;
    orderType?: string;
    limit?: number;
  }): Promise<Order[]> {
    const apiParams = {
      ...(params?.limit ? { limit: params.limit } : {}),
      ...(params?.status ? { status: params.status } : {}),
      ...(params?.orderType
        ? { orderType: params.orderType === 'dine-in' ? 'dine_in' : params.orderType }
        : {}),
    };

    const response = await apiClient.get('/orders', { params: apiParams });
    const payload = unwrap<{ orders: BackendOrder[] }>(response.data);
    return (payload.orders ?? []).map(normalizeBackendOrder);
  },

  async getOrderById(orderId: string): Promise<Order> {
    const response = await apiClient.get(`/orders/${orderId}`);
    const payload = unwrap<BackendOrder>(response.data);
    return normalizeBackendOrder(payload);
  },

  async updateOrderStatus(orderId: string, status: OrderStatus, noShow?: true) {
    const response = await apiClient.patch(`/orders/${orderId}`, { status, noShow });
    const payload = unwrap<BackendOrder>(response.data);
    return normalizeBackendOrder(payload);
  },
};
