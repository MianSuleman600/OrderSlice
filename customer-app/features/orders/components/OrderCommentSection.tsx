'use client';

import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { Send } from 'lucide-react';
import { cn } from '@/lib/utils';
import { commentApi, type OrderComment } from '../api/commentApi';
import { connectSocket } from '@/lib/socketClient';

interface OrderCommentSectionProps {
  orderId: string;
  shopName?: string;
}

let tempIdCounter = 0;

export default function OrderCommentSection({ orderId, shopName }: OrderCommentSectionProps) {
  const [commentMap, setCommentMap] = useState<Map<string, OrderComment>>(new Map());
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const comments = useMemo(
    () =>
      Array.from(commentMap.values()).sort(
        (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
      ),
    [commentMap]
  );

  const fetchComments = useCallback(async () => {
    try {
      const data = await commentApi.getComments(orderId);
      setCommentMap(new Map(data.map((c) => [c.id, c])));
    } catch {
    } finally {
      setLoading(false);
    }
  }, [orderId]);

  useEffect(() => {
    fetchComments();
  }, [fetchComments]);

  useEffect(() => {
    const socket = connectSocket();
    const handler = (data: { comment: OrderComment }) => {
      if (data.comment.orderId === orderId) {
        setCommentMap((prev) => {
          if (prev.has(data.comment.id)) return prev;
          const next = new Map(prev);
          next.set(data.comment.id, data.comment);
          return next;
        });
      }
    };
    socket.on('comment:new', handler);
    return () => {
      socket.off('comment:new', handler);
    };
  }, [orderId]);

  useEffect(() => {
    if (containerRef.current) {
      containerRef.current.scrollTop = containerRef.current.scrollHeight;
    }
  }, [commentMap]);

  const handleSend = async () => {
    if (!message.trim() || sending) return;
    const tempId = `temp-${++tempIdCounter}`;
    const optimisticComment: OrderComment = {
      id: tempId,
      shopId: '',
      orderId,
      authorType: 'customer',
      authorName: 'You',
      message: message.trim(),
      createdAt: new Date().toISOString(),
    };
    setSending(true);
    setMessage('');
    setCommentMap((prev) => {
      const next = new Map(prev);
      next.set(tempId, optimisticComment);
      return next;
    });
    try {
      const realComment = await commentApi.addComment(orderId, message.trim());
      setCommentMap((prev) => {
        const next = new Map(prev);
        next.delete(tempId);
        next.set(realComment.id, realComment);
        return next;
      });
    } catch {
      setCommentMap((prev) => {
        const next = new Map(prev);
        next.delete(tempId);
        return next;
      });
    } finally {
      setSending(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="rounded-xl border border-border bg-card overflow-hidden">
      <div className="flex items-center gap-2 border-b border-border px-4 py-2.5">
        <span className="text-xs font-semibold text-foreground">Chat</span>
        <span className="text-[10px] text-muted-foreground ml-auto">
          {comments.length} msg
        </span>
      </div>

      <div ref={containerRef} className="flex flex-col gap-1.5 px-3 py-2 max-h-52 overflow-y-auto scroll-smooth">
        {loading ? (
          <div className="space-y-2 py-4">
            {[1, 2].map((i) => (
              <div key={i} className="flex gap-2">
                <div className="h-5 w-5 rounded-full bg-muted animate-pulse shrink-0" />
                <div className="flex-1 space-y-1">
                  <div className="h-2 w-16 bg-muted rounded animate-pulse" />
                  <div className="h-6 w-3/4 bg-muted rounded-lg animate-pulse" />
                </div>
              </div>
            ))}
          </div>
        ) : comments.length === 0 ? (
          <div className="py-6 text-center">
            <p className="text-xs text-muted-foreground">No messages yet</p>
            <p className="text-[10px] text-muted-foreground/60 mt-0.5">
              Send a message to {shopName || 'the shop'}
            </p>
          </div>
        ) : (
          comments.map((comment) => {
            const isCustomer = comment.authorType === 'customer';
            const isTemp = comment.id.startsWith('temp-');
            return (
              <div key={comment.id} className={cn('flex gap-1.5', isCustomer ? 'flex-row' : 'flex-row')}>
                <div
                  className={cn(
                    'mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[7px] font-bold',
                    isCustomer ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground',
                    isTemp && 'opacity-50'
                  )}
                >
                  {isCustomer ? 'U' : 'S'}
                </div>
                <div className="flex-1 min-w-0">
                  <div className={cn(
                    'rounded-xl px-2.5 py-1.5 text-xs leading-relaxed',
                    isCustomer
                      ? 'bg-primary/10 text-foreground rounded-tl-sm'
                      : 'bg-muted/60 text-foreground rounded-tr-sm',
                    isTemp && 'opacity-60'
                  )}>
                    <div className="flex items-center gap-1.5 mb-0.5">
                      <span className={cn('text-[10px] font-semibold', isTemp ? 'text-muted-foreground' : 'text-foreground')}>
                        {comment.authorName || (isCustomer ? 'You' : shopName || 'Shop')}
                      </span>
                      <span className="text-[9px] text-muted-foreground/60">
                        {new Date(comment.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                      {isTemp && <span className="text-[9px] text-muted-foreground italic">sending...</span>}
                    </div>
                    {comment.message}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      <div className="border-t border-border px-3 py-2">
        <div className="flex items-center gap-1.5">
          <input
            type="text"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Type..."
            disabled={sending}
            className="flex-1 rounded-lg border border-border bg-muted/30 px-3 py-1.5 text-xs text-foreground outline-none placeholder:text-muted-foreground/50 focus:border-primary/40 disabled:opacity-50"
          />
          <button
            type="button"
            onClick={handleSend}
            disabled={!message.trim() || sending}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground transition hover:brightness-110 disabled:opacity-40"
            aria-label="Send"
          >
            <Send className="h-3 w-3" />
          </button>
        </div>
      </div>
    </div>
  );
}
