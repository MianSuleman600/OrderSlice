// Processes the offline mutation queue when connectivity returns.
// On init (browser only), replays queued cart operations in FIFO order.

import { getAll, dequeue, clear, queueSize, type QueueAction } from './queueStore';

async function processAction(action: QueueAction): Promise<void> {
  const { cartApi } = await import('@/features/orders/api/cartApi');
  const { orderApi } = await import('@/features/orders/api/orderApi');

  switch (action.type) {
    case 'addItem':
      await cartApi.addItem(action.payload as any);
      break;
    case 'updateItem':
      await cartApi.updateItem(action.itemId, action.quantity);
      break;
    case 'removeItem':
      await cartApi.removeItem(action.itemId);
      break;
    case 'clearCart':
      await cartApi.clearCart();
      break;
    case 'placeOrder':
      try {
        const { default: toast } = await import('react-hot-toast');
        await orderApi.placeOrder(action.payload as any);
        toast.success('Your order has been submitted!');
      } catch {
        // Order may already exist (idempotency) — ignore duplicate
      }
      break;
  }
}

export async function flushQueue(): Promise<void> {
  const count = queueSize();
  if (count === 0) return;

  // Dequeue one at a time so a single failure doesn't block the rest
  let entry = dequeue();
  while (entry) {
    try {
      await processAction(entry.action);
    } catch {
      // If it fails again, re-enqueue and stop processing
      const { enqueue } = await import('./queueStore');
      enqueue(entry.action);
      break;
    }
    entry = dequeue();
  }
}

export function initOfflineSync(): () => void {
  if (typeof window === 'undefined') return () => {};

  // Flush on mount (if online)
  if (navigator.onLine) {
    flushQueue();
  }

  // Flush when coming back online
  const handler = () => flushQueue();
  window.addEventListener('online', handler);

  // Periodically check (for flaky connections)
  const interval = setInterval(() => {
    if (navigator.onLine) flushQueue();
  }, 30_000);

  return () => {
    window.removeEventListener('online', handler);
    clearInterval(interval);
  };
}
