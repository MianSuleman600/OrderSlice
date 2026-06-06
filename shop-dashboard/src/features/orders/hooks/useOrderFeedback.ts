'use client';

import { useCallback, useEffect, useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import {
  orderCommentsService,
  type OrderCommentDTO,
} from '../services/orderCommentsService';
import type { CreateOrderFeedbackInput, OrderFeedbackEntry } from '../types/orderFeedback';
import { connectSocket } from '@/src/lib/socketClient';

const COMMENTS_KEY = ['order-comments'] as const;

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

function useAddCommentMutation(orderId: string) {
  const queryClient = useQueryClient();
  const queryKey = [...COMMENTS_KEY, 'order', orderId];

  return useMutation({
    mutationFn: (input: CreateOrderFeedbackInput) =>
      orderCommentsService.addComment({ orderId: input.orderId, message: input.message }),
    onMutate: async (input) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<OrderCommentDTO[]>(queryKey);

      const optimistic: OrderCommentDTO = {
        id: `temp-${Date.now()}`,
        shopId: '',
        orderId,
        authorType: 'shop',
        authorName: input.author,
        message: input.message,
        createdAt: new Date().toISOString(),
      };

      queryClient.setQueryData<OrderCommentDTO[]>(queryKey, (old) =>
        old ? [...old, optimistic] : [optimistic],
      );

      return { previous };
    },
    onError: (_err, _input, context) => {
      if (context?.previous) {
        queryClient.setQueryData(queryKey, context.previous);
      }
      toast.error('Failed to add comment.');
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey });
    },
  });
}

export function useOrderFeedback(orderId: string) {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: [...COMMENTS_KEY, 'order', orderId],
    queryFn: () => orderCommentsService.getComments(orderId),
    enabled: Boolean(orderId),
  });

  const mutation = useAddCommentMutation(orderId);

  const entries = useMemo(
    () => sortByCreatedAsc((query.data ?? []).map(toEntry)),
    [query.data],
  );

  const addFeedback = useCallback(
    (input: CreateOrderFeedbackInput) => mutation.mutateAsync(input),
    [mutation],
  );

  // Real-time: listen for new comments via socket
  useEffect(() => {
    if (!orderId) return;

    const socket = connectSocket();

    const handler = (data: { comment: OrderCommentDTO }) => {
      if (data.comment.orderId === orderId) {
        queryClient.setQueryData<OrderCommentDTO[]>(
          [...COMMENTS_KEY, 'order', orderId],
          (old) => {
            if (old?.some((c) => c.id === data.comment.id)) return old;
            return old ? [...old, data.comment] : [data.comment];
          },
        );
      }
    };

    socket.on('comment:new', handler);
    return () => {
      socket.off('comment:new', handler);
    };
  }, [orderId, queryClient]);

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

export function useOrderFeedbackHistory() {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: [...COMMENTS_KEY, 'history'],
    queryFn: () => orderCommentsService.getHistory(),
  });

  const entries = useMemo(
    () => sortByCreatedAsc((query.data ?? []).map(toEntry)),
    [query.data],
  );

  // Real-time: add new comments to cache instantly
  useEffect(() => {
    const socket = connectSocket();

    const handler = () => {
      queryClient.invalidateQueries({ queryKey: [...COMMENTS_KEY, 'history'] });
    };

    socket.on('comment:new', handler);
    return () => {
      socket.off('comment:new', handler);
    };
  }, [queryClient]);

  return {
    entries,
    feedbackCount: entries.length,
    isLoading: query.isLoading,
    isError: query.isError,
    error: query.error,
    refetch: query.refetch,
  };
}
