// Processes the offline mutation queue when connectivity returns.
// On init (browser only), replays queued cart/order operations in FIFO order.
//
// The queue is stored in IndexedDB (see lib/queueStore.ts) and is SHARED with
// the service worker, which enqueues offline POST /orders requests.

import {
  getAll,
  remove,
  update,
  queueSize,
  MAX_RETRIES,
  type QueueAction,
  type QueueEntry,
} from './queueStore';

function statusOf(err: unknown): number | undefined {
  return (err as { response?: { status?: number } })?.response?.status;
}

async function processAction(action: QueueAction): Promise<boolean> {
  const { cartApi } = await import('@/features/orders/api/cartApi');
  const { orderApi } = await import('@/features/orders/api/orderApi');

  switch (action.type) {
    case 'addItem':
      await cartApi.addItem(action.payload as Parameters<typeof cartApi.addItem>[0]);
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
      return !('queued' in await orderApi.placeOrder(action.payload as Parameters<typeof orderApi.placeOrder>[0]));
  }
  return true;
}

let flushing = false;

export async function flushQueue(): Promise<void> {
  if (flushing) return;
  flushing = true;

  try {
    if ((await queueSize()) === 0) return;
    const entries = await getAll();
    for (const entry of entries) {
      if (entry.action.type === 'placeOrder' && !entry.action.payload.checkoutUserId) {
        await remove(entry.id);
        await notifyDropped(entry);
        continue;
      }
      try {
        if (!(await processAction(entry.action))) break;
        await remove(entry.id);
        await notifySuccess(entry);
      } catch (err) {
        const status = statusOf(err);
        if (status === 401) break;

        // A replay of an existing order returns success. A conflict needs attention.
        if (status === 409) {
          await remove(entry.id);
          await notifyDropped(entry);
          continue;
        }

        // Offline again — stop; we'll retry on the next 'online'/interval tick.
        if (typeof navigator !== 'undefined' && !navigator.onLine) {
          break;
        }

        // Real failure: bump retry count, dead-letter past the cap so a poison
        // message can't loop forever.
        const next: QueueEntry = { ...entry, retries: entry.retries + 1 };
        if (next.retries >= MAX_RETRIES) {
          await remove(entry.id);
          await notifyDropped(entry);
        } else {
          await update(next);
        }
        // Continue with the next entry rather than blocking the whole queue.
      }
    }
  } finally {
    flushing = false;
  }
}

async function notifySuccess(entry: QueueEntry): Promise<void> {
  if (entry.action.type !== 'placeOrder') return;
  try {
    const { default: toast } = await import('react-hot-toast');
    toast.success('Your queued order has been submitted!');
  } catch { /* toast unavailable */ }
}

async function notifyDropped(entry: QueueEntry): Promise<void> {
  if (entry.action.type !== 'placeOrder') return;
  try {
    const { default: toast } = await import('react-hot-toast');
    toast.error('A queued order could not be submitted. Please try again.');
  } catch { /* toast unavailable */ }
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

  // Listen for the SW telling us it queued something while offline.
  const swHandler = (event: MessageEvent) => {
    if (event.data?.type === 'offline-queued' && navigator.onLine) flushQueue();
  };
  navigator.serviceWorker?.addEventListener('message', swHandler);

  // Periodically check (for flaky connections)
  const interval = setInterval(() => {
    if (navigator.onLine) flushQueue();
  }, 30_000);

  return () => {
    window.removeEventListener('online', handler);
    navigator.serviceWorker?.removeEventListener('message', swHandler);
    clearInterval(interval);
  };
}
