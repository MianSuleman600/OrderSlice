'use client';

import { useCallback, useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import {
  orderCommentsService,
  type OrderCommentDTO,
} from '../services/orderCommentsService';
import type { CreateOrderFeedbackInput, OrderFeedbackEntry } from '../types/orderFeedback';

const COMMENTS_KEY = ['order-comments'] as const;

/**
 * Maps a backend OrderComment into the flat OrderFeedbackEntry shape the UI
 * components consume. The backend has no threaded replies, so parentId is
 * always undefined — every comment renders as a top-level entry.
 */
function toEntry(comment: OrderCommentDTO): OrderFeedbackEntry {
  return {
    id: comment.id,
    orderId: comment.orderId,
    author: comment.authorName?.trim() || (comment.authorType === 'shop' ? 'Shop team' : 'Customer'),
    message: comment.message,
    kind: comment.authorType === 'customer' ? 'customer-comment' : 'shop-comment',
    parentId: undefined,
    createdAt: comment.createdAt,
  };
}

function sortByCreatedAsc(entries: OrderFeedbackEntry[]) {
  return [...entries].sort(
    (left, right) => new Date(left.createdAt).getTime() - new Date(right.createdAt).getTime(),
  );
}

/**
 * Shared add-comment mutation. Invalidates both the per-order and history
 * queries so every view refreshes after a successful post.
 */
function useAddCommentMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: CreateOrderFeedbackInput) =>
      orderCommentsService.addComment({ orderId: input.orderId, message: input.message }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: COMMENTS_KEY });
      toast.success('Comment added.');
    },
    onError: (error: unknown) => {
      const message = error instanceof Error ? error.message : 'Failed to add comment.';
      toast.error(message);
    },
  });
}

/**
 * Per-order comments, backed by the real backend. Keeps the same exported
 * shape the OrderFeedbackPanel consumes ({ entries, feedbackCount, addFeedback }),
 * plus loading/error flags and the mutation state.
 */
export function useOrderFeedback(orderId: string) {
  const query = useQuery({
    queryKey: [...COMMENTS_KEY, 'order', orderId],
    queryFn: () => orderCommentsService.getComments(orderId),
    enabled: Boolean(orderId),
  });

  const mutation = useAddCommentMutation();

  const entries = useMemo(
    () => sortByCreatedAsc((query.data ?? []).map(toEntry)),
    [query.data],
  );

  const addFeedback = useCallback(
    (input: CreateOrderFeedbackInput) => mutation.mutateAsync(input),
    [mutation],
  );

  return {
    entries,
    feedbackCount: entries.length,
    addFeedback,
    isLoading: query.isLoading,
    isError: query.isError,
    error: query.error,
    isAdding: mutation.isPending,
    refetch: query.refetch,
  };
}

/**
 * Shop-wide recent comment history, backed by the real backend. Keeps the same
 * exported shape ({ entries, feedbackCount }) the history page consumes, plus
 * loading/error flags.
 */
export function useOrderFeedbackHistory() {
  const query = useQuery({
    queryKey: [...COMMENTS_KEY, 'history'],
    queryFn: () => orderCommentsService.getHistory(),
  });

  const entries = useMemo(
    () => sortByCreatedAsc((query.data ?? []).map(toEntry)),
    [query.data],
  );

  return {
    entries,
    feedbackCount: entries.length,
    isLoading: query.isLoading,
    isError: query.isError,
    error: query.error,
    refetch: query.refetch,
  };
}
