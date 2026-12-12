// features/orders/types/index.ts
import type { ImageData } from "@/src/components/media/AppImage";

export type OrderStatus = 'new' | 'accepted' | 'preparing' | 'ready' | 'dispatched' | 'delivered' | 'cancelled' | 'rejected';
export const isPastOrder = (status: OrderStatus) => status === 'delivered' || status === 'cancelled' || status === 'rejected';
export type OrderType = 'delivery' | 'takeaway' | 'dine_in' | 'online';
export type PaymentType = 'cash' | 'online' | 'jazzcash' | 'easypaisa';

export type OrderItem = {
  id: string;
  orderId: string;
  menuItemId: string;
  image?: ImageData;
  variantId: string | null;
  name: string;
  sizeName: string | null;
  baseUnitPrice: string;
  unitCommissionAmount: string;
  unitPrice: string;
  quantity: number;
  subtotal: string;
  notes: string | null;
  createdAt: string;
};

export type Order = {
  id: string;
  shopId: string;
  customerId: string | null;
  addressId: string | null;
  tableNumber: string | null;
  status: OrderStatus;
  orderType: OrderType;
  totalAmount: string;
  taxAmount: string;
  deliveryFee: string;
  platformFee: string;
  paymentType: PaymentType | null;
  notes: string | null;
  idempotencyKey: string | null;
  createdAt: string;
  updatedAt: string;
  items: OrderItem[];
  shop?: {
    profile: {
      shopName: string;
      logoUrl: string | null;
      slug: string | null;
      supportPhone?: string | null;
    } | null;
  };
  address?: CustomerAddress | null;
  deliveryAddressText?: string | null;
  deliveryLandmark?: string | null;
  deliveryLat?: number | null;
  deliveryLng?: number | null;
  deliveryZoneId?: string | null;
  recipientName?: string | null;
  recipientPhone?: string | null;
};

export type CustomerAddress = {
  id: string;
  customerId: string;
  label: string;
  addressLine1: string;
  addressLine2: string | null;
  city: string;
  latitude: number | null;
  longitude: number | null;
  isDefault: boolean;
  zoneId?: string | null;
  landmark?: string | null;
  recipientName?: string | null;
  recipientPhone?: string | null;
  isForSomeoneElse?: boolean;
  createdAt: string;
  updatedAt: string;
};

export type CartSelectedModifier = {
  modifierId: string;
  name?: string;
  quantity: number;
  unitPrice: string;
};

export type CartItem = {
  id: string;
  cartId: string;
  menuItemId: string;
  variantId: string | null;
  dealId: string | null;
  name: string;
  sizeName: string | null;
  unitPrice: string;
  quantity: number;
  notes: string | null;
  selectedModifiers?: CartSelectedModifier[] | null;
  dealSnapshot: Array<{
    menuItemId: string;
    name: string;
    quantity: number;
    unitPrice: number;
    variantName?: string;
  }> | null;
  createdAt: string;
  updatedAt: string;
};

export type Cart = {
  id: string;
  customerId: string;
  shopId: string;
  createdAt: string;
  updatedAt: string;
  items: CartItem[];
  shop: {
    id: string;
    isAcceptingOrders: boolean;
    profile: {
      shopName: string;
      logoUrl: string | null;
      slug: string | null;
    } | null;
    settings: {
      minOrderAmount: number | null;
      avgPrepTimeMins: number | null;
      enabledPaymentMethods: unknown;
      taxRate: number | null;
      deliveryFee: number | null;
      freeDeliveryMin: number | null;
    } | null;
  };
};

export type PlaceOrderPayload = {
  addressId?: string;
  orderType: OrderType;
  paymentType?: PaymentType;
  tableNumber?: string;
  notes?: string;
  returnUrl?: string;
  idempotencyKey?: string;
  checkoutUserId?: string;
  checkoutPhone?: string;
  customerMobile?: string;
  redeemPoints?: number;
};

export type GatewayFormPost = {
  url: string;
  fields: Record<string, string>;
};

export type PaymentInitResult = {
  transactionId: string;
  provider?: string;
  redirectUrl?: string | null;
  /** Hosted-checkout form-POST (JazzCash/EasyPaisa) — auto-submitted by the browser. */
  formPost?: GatewayFormPost | null;
};

export type OrderPaymentStatus = {
  orderId: string;
  paymentType: string;
  totalAmount: number;
  status: string;
  transaction: {
    id: string;
    provider: string;
    transactionId: string | null;
    status: string;
    amount: number;
    errorMessage: string | null;
    processedAt: string | null;
  } | null;
};

// NOTE: The server now prices everything. The client must NOT send unitPrice,
// name, or sizeName — those are derived server-side and returned on the cart
// response (CartItem). We only send identifiers + quantity (+ optional notes
// and modifier selections).
export type AddCartItemPayload = {
  shopId: string;
  menuItemId: string;
  variantId?: string;
  dealId?: string;
  quantity: number;
  selectedModifiers?: Array<{ groupId: string; optionId: string }>;
  notes?: string;
  dealSnapshot?: Array<{
    menuItemId: string;
    name: string;
    quantity: number;
    unitPrice: number;
    variantName?: string;
  }>;
};

export const ORDER_STATUS_STEPS: OrderStatus[] = [
  'new',
  'accepted',
  'preparing',
  'ready',
  'dispatched',
  'delivered',
];

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  new: 'Order Placed',
  accepted: 'Accepted',
  preparing: 'Preparing',
  ready: 'Ready',
  dispatched: 'On the Way',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
  rejected: 'Rejected',
};
