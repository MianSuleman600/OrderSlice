'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { toast } from 'react-hot-toast';
import { CornerDownLeft, LifeBuoy, MessageSquareText, Send, Tag } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import type { Order } from '../schemas/orderSchemas';
import { useOrderFeedback } from '../hooks/useOrderFeedback';
import type { OrderFeedbackEntry, OrderFeedbackKind } from '../types/orderFeedback';
import { cn } from '@/lib/utils';

type ComposerMode = {
  type: 'new' | 'reply';
  parent?: OrderFeedbackEntry;
};

const KIND_STYLES: Record<OrderFeedbackKind, string> = {
  'customer-comment': 'bg-primary/10 text-primary border-primary/20',
  'shop-comment': 'bg-muted text-muted-foreground border-border',
};

const KIND_LABELS: Record<OrderFeedbackKind, string> = {
  'customer-comment': 'Customer',
  'shop-comment': 'Shop',
};

export function OrderFeedbackPanel({ order, author }: { order: Order; author: string }) {
  const { entries, feedbackCount, addFeedback, isLoading, isError, isAdding } =
    useOrderFeedback(order.id);
  const [composerOpen, setComposerOpen] = useState(false);
  const [composerMode, setComposerMode] = useState<ComposerMode>({ type: 'new' });
  const [message, setMessage] = useState('');

  const shopAuthor = author || 'Shop team';

  const latestEntry = useMemo(() => entries[entries.length - 1], [entries]);

  // The backend stores flat comments (no threaded replies), so every entry is
  // rendered as a top-level bubble.
  const threadRoots = entries;

  const openComposer = () => {
    setComposerMode({ type: 'new' });
    setMessage('');
    setComposerOpen(true);
  };

  const openReply = (entry: OrderFeedbackEntry) => {
    setComposerMode({ type: 'reply', parent: entry });
    setMessage('');
    setComposerOpen(true);
  };

  const handleSubmit = async () => {
    if (!message.trim()) {
      toast.error('Add a comment first.');
      return;
    }

    try {
      await addFeedback({
        orderId: order.id,
        author: shopAuthor,
        message,
        kind: 'shop-comment',
      });
      setMessage('');
      setComposerOpen(false);
      setComposerMode({ type: 'new' });
    } catch {
      // Error toast is handled by the mutation's onError.
    }
  };

  return (
    <Card className="overflow-hidden rounded-[2rem] border-border shadow-sm">
      <CardHeader className="border-b border-border bg-muted/20">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
          <div className="space-y-1">
            <CardTitle className="flex items-center gap-2 text-lg font-black tracking-tight">
              <MessageSquareText className="h-5 w-5 text-primary" />
              Order comments
            </CardTitle>
            <p className="text-sm text-muted-foreground">
              View customer comments, reply from the shop, or raise a ticket for admin.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 lg:justify-end">
            <Badge variant="outline" className="border-border bg-background px-3 py-1 font-bold">
              {feedbackCount} comment{feedbackCount === 1 ? '' : 's'}
            </Badge>
            {latestEntry && (
              <Badge variant="outline" className="border-primary/20 bg-primary/10 px-3 py-1 font-bold text-primary">
                Last update {new Date(latestEntry.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </Badge>
            )}
            <Button onClick={openComposer} size="sm" className="gap-2 font-black uppercase tracking-[0.2em]">
              <Send className="h-4 w-4" />
              Add comment
            </Button>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-4 p-6">
        {isLoading && (
          <div className="rounded-[1.5rem] border border-dashed border-border px-4 py-10 text-center text-sm text-muted-foreground">
            Loading comments…
          </div>
        )}

        {!isLoading && isError && (
          <div className="rounded-[1.5rem] border border-dashed border-destructive/40 bg-destructive/5 px-4 py-10 text-center text-sm text-destructive">
            Failed to load comments. Please try again.
          </div>
        )}

        {!isLoading && !isError && threadRoots.map((entry) => (
          <article key={entry.id} className="rounded-[1.5rem] border border-border bg-background p-4 shadow-sm">
            <CommentBubble
              entry={entry}
              onReply={() => openReply(entry)}
              orderId={order.id}
            />
          </article>
        ))}

        {!isLoading && !isError && threadRoots.length === 0 && (
          <div className="rounded-[1.5rem] border border-dashed border-border px-4 py-10 text-center text-sm text-muted-foreground">
            No comments yet for this order.
          </div>
        )}
      </CardContent>

      <Dialog open={composerOpen} onOpenChange={setComposerOpen}>
        <DialogContent className="max-w-xl rounded-[2rem] border-border p-0">
          <div className="border-b border-border bg-muted/20 px-6 py-5">
            <DialogHeader>
              <DialogTitle className="text-xl font-black tracking-tight">
                {composerMode.type === 'reply' ? 'Reply to comment' : 'Add comment'}
              </DialogTitle>
              <DialogDescription>
                Your comment will be added from the shop side on this order.
              </DialogDescription>
            </DialogHeader>
          </div>

          <div className="space-y-5 px-6 py-6">
            {composerMode.parent && (
              <div className="rounded-2xl border border-border bg-muted/20 p-4 text-sm text-muted-foreground">
                <p className="font-bold text-foreground">Replying to {composerMode.parent.author}</p>
                <p className="mt-2 leading-6">{composerMode.parent.message}</p>
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="order-comment-message">Comment</Label>
              <Textarea
                id="order-comment-message"
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                placeholder="Write your reply here."
                className="min-h-32"
              />
            </div>
          </div>

          <DialogFooter className="border-t border-border bg-muted/10 px-6 py-4">
            <Button variant="outline" onClick={() => setComposerOpen(false)} disabled={isAdding}>
              Cancel
            </Button>
            <Button onClick={handleSubmit} disabled={isAdding} className="gap-2 font-black uppercase tracking-[0.2em]">
              <Send className="h-4 w-4" />
              {isAdding ? 'Sending…' : 'Send'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}

function CommentBubble({
  entry,
  onReply,
  orderId,
  isReply = false,
}: {
  entry: OrderFeedbackEntry;
  onReply: () => void;
  orderId: string;
  isReply?: boolean;
}) {
  return (
    <div className={cn('space-y-3', isReply && 'rounded-xl bg-muted/10 p-3')}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline" className={cn('capitalize', KIND_STYLES[entry.kind])}>
              {KIND_LABELS[entry.kind]}
            </Badge>
            <span className="text-sm font-black text-foreground">{entry.author}</span>
          </div>
          <p className="text-sm leading-6 text-muted-foreground">{entry.message}</p>
        </div>

        <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-muted-foreground">
          <Tag className="h-3.5 w-3.5" />
          {new Date(entry.createdAt).toLocaleDateString()} {new Date(entry.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1 text-sm">
        <button
          type="button"
          onClick={onReply}
          className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <CornerDownLeft className="h-3.5 w-3.5" />
          Reply
        </button>
        <Link
          href={`/dashboard/support?orderId=${orderId}&subject=${encodeURIComponent(`Issue from comment ${entry.id}`)}`}
          className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <LifeBuoy className="h-3.5 w-3.5" />
          Raise Ticket
        </Link>
      </div>
    </div>
  );
}