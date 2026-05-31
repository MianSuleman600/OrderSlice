import { OrderStatus } from '../schemas/orderSchemas';

export const formatPKR = (amount: number) => {
  return new Intl.NumberFormat('en-PK', {
    style: 'currency',
    currency: 'PKR',
    minimumFractionDigits: 0,
  }).format(amount);
};

export const getOrderTypeLabel = (orderType: 'delivery' | 'takeaway' | 'dine-in' | 'online') => {
  if (orderType === 'dine-in') return 'Dine In';
  if (orderType === 'takeaway') return 'Takeaway';
  if (orderType === 'delivery') return 'Delivery';
  return 'Online';
};

export const getStatusUI = (status: OrderStatus) => {
  const map: Record<OrderStatus, { label: string; class: string }> = {
    new: { label: 'New', class: 'bg-amber-100 text-amber-700 border-amber-200' },
    accepted: { label: 'Accepted', class: 'bg-blue-100 text-blue-700 border-blue-200' },
    preparing: { label: 'Preparing', class: 'bg-indigo-100 text-indigo-700 border-indigo-200' },
    ready: { label: 'Ready', class: 'bg-emerald-100 text-emerald-700 border-emerald-200' },
    dispatched: { label: 'Dispatched', class: 'bg-violet-100 text-violet-700 border-violet-200' },
    delivered: { label: 'Delivered', class: 'bg-green-100 text-green-700 border-green-200' },
    cancelled: { label: 'Cancelled', class: 'bg-red-100 text-red-700 border-red-200' },
  };

  return map[status] || { label: status, class: 'bg-gray-100' };
};
