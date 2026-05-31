// localStorage-based offline queue for cart/order mutations.

const STORAGE_KEY = 'os_offline_queue';

export type QueueAction =
  | { type: 'addItem'; payload: unknown }
  | { type: 'updateItem'; itemId: string; quantity: number }
  | { type: 'removeItem'; itemId: string }
  | { type: 'clearCart' }
  | { type: 'placeOrder'; payload: Record<string, unknown>; idempotencyKey: string };

type QueueEntry = {
  id: string;
  action: QueueAction;
  createdAt: string;
};

function read(): QueueEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function write(entries: QueueEntry[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
  } catch {
    /* storage full — discard oldest */
  }
}

export function enqueue(action: QueueAction): void {
  const entries = read();
  entries.push({
    id: `${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
    action,
    createdAt: new Date().toISOString(),
  });
  write(entries);
}

export function dequeue(): QueueEntry | undefined {
  const entries = read();
  const entry = entries.shift();
  write(entries);
  return entry;
}

export function peek(): QueueEntry | undefined {
  return read()[0];
}

export function getAll(): QueueEntry[] {
  return read();
}

export function clear(): void {
  write([]);
}

export function queueSize(): number {
  return read().length;
}
