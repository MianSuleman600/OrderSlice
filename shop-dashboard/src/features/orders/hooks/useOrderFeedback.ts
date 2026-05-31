'use client';

import { useCallback, useMemo, useState } from 'react';
import type { CreateOrderFeedbackInput, OrderFeedbackEntry } from '../types/orderFeedback';

const STORAGE_KEY = 'orderslice.shop-dashboard.order-feedback.v1';

const SEEDED_FEEDBACK: OrderFeedbackEntry[] = [
  {
    id: 'FDB-201',
    orderId: 'ORD-1251',
    author: 'Customer',
    kind: 'customer-comment',
    message: 'Please ask the rider to use the side entrance because the main gate closes after 8 PM.',
    createdAt: '2026-03-29T09:00:00Z',
  },
  {
    id: 'FDB-202',
    orderId: 'ORD-1251',
    parentId: 'FDB-201',
    author: 'Pizza Palace',
    kind: 'shop-comment',
    message: 'Noted. We have shared this with the rider.',
    createdAt: '2026-03-29T09:05:00Z',
  },
  {
    id: 'FDB-203',
    orderId: 'ORD-1250',
    author: 'Pizza Palace',
    kind: 'shop-comment',
    message: 'Extra ketchup packed and pickup team informed.',
    createdAt: '2026-03-29T09:20:00Z',
  },
];

function normalizeKind(value: unknown): OrderFeedbackEntry['kind'] {
  return value === 'customer-comment' || value === 'customer-issue' ? 'customer-comment' : 'shop-comment';
}

function normalizeParentId(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value : undefined;
}

function sortFeedback(entries: OrderFeedbackEntry[]) {
  return [...entries].sort(
    (left, right) => new Date(left.createdAt).getTime() - new Date(right.createdAt).getTime(),
  );
}

function normalizeEntry(entry: Partial<OrderFeedbackEntry> & { id: string; orderId: string; author: string; message: string; createdAt: string }): OrderFeedbackEntry {
  return {
    id: entry.id,
    orderId: entry.orderId,
    author: entry.author,
    message: entry.message,
    kind: normalizeKind(entry.kind),
    parentId: normalizeParentId(entry.parentId),
    createdAt: entry.createdAt,
  };
}

function loadFeedback(): OrderFeedbackEntry[] {
  if (typeof window === 'undefined') return sortFeedback(SEEDED_FEEDBACK);

  const stored = window.localStorage.getItem(STORAGE_KEY);
  if (!stored) return sortFeedback(SEEDED_FEEDBACK);

  try {
    const parsed = JSON.parse(stored) as Array<Partial<OrderFeedbackEntry> & { id: string; orderId: string; author: string; message: string; createdAt: string }>;
    return sortFeedback(parsed.map(normalizeEntry));
  } catch {
    return sortFeedback(SEEDED_FEEDBACK);
  }
}

function persistFeedback(entries: OrderFeedbackEntry[]) {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
}

function createFeedbackId() {
  return `FDB-${Math.floor(Date.now() / 1000).toString().slice(-6)}-${Math.random().toString(36).slice(2, 5)}`;
}

function useOrderFeedbackStore() {
  const [allEntries, setAllEntries] = useState<OrderFeedbackEntry[]>(() => loadFeedback());

  const addFeedback = useCallback((input: CreateOrderFeedbackInput) => {
    const nextEntry: OrderFeedbackEntry = {
      id: createFeedbackId(),
      orderId: input.orderId,
      author: input.author,
      message: input.message.trim(),
      kind: input.kind,
      parentId: input.parentId?.trim() || undefined,
      createdAt: new Date().toISOString(),
    };

    setAllEntries((current) => {
      const nextEntries = sortFeedback([...current, nextEntry]);
      persistFeedback(nextEntries);
      return nextEntries;
    });

    return nextEntry;
  }, []);

  return {
    allEntries,
    addFeedback,
  };
}

export function useOrderFeedback(orderId: string) {
  const { allEntries, addFeedback } = useOrderFeedbackStore();

  const entries = useMemo(
    () => allEntries.filter((entry) => entry.orderId === orderId),
    [allEntries, orderId],
  );

  return {
    entries,
    feedbackCount: entries.length,
    addFeedback,
  };
}

export function useOrderFeedbackHistory() {
  const { allEntries } = useOrderFeedbackStore();

  return {
    entries: allEntries,
    feedbackCount: allEntries.length,
  };
}