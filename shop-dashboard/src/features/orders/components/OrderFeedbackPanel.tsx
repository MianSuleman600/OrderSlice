'use client';

import { useMemo, useState } from 'react';
import { toast } from 'react-hot-toast';
import { Send, MessageSquareText } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import type { Order } from '../schemas/orderSchemas';
import { useOrderFeedback } from '../hooks/useOrderFeedback';
import type { OrderFeedbackEntry } from '../types/orderFeedback';
import { cn } from '@/lib/utils';

export function OrderFeedbackPanel({ order, author }: { order: Order; author: string }) {
  const { entries, addFeedback, isLoading, isError, isAdding } = useOrderFeedback(order.id);
  const [composerOpen, setComposerOpen] = useState(false);
  const [message, setMessage] = useState('');

  const shopAuthor = author || 'Shop team';

  const openComposer = () => {
    setMessage('');
    setComposerOpen(true);
  };

  const handleSubmit = async () => {
    if (!message.trim()) {
      toast.error('Add a comment first.');
      return;
    }
    try {
      await addFeedback({ orderId: order.id, author: shopAuthor, message, kind: 'shop-comment' });
      setMessage('');
      setComposerOpen(false);
    } catch {}
  };

  return (
    <>
      <Card className="overflow-hidden border-border shadow-sm">
        <CardHeader className="border-b border-border px-4 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <MessageSquareText className="h-4 w-4 text-primary shrink-0" />
              <span className="text-sm font-semibold text-foreground">Comments</span>
              <span className="text-[11px] text-muted-foreground">({entries.length})</span>
            </div>
            <Button onClick={openComposer} size="sm" className="h-7 gap-1 text-[11px] font-semibold px-3">
              <Send className="h-3 w-3" />
              Reply
            </Button>
          </div>
        </CardHeader>

        <CardContent className="px-4 py-3 max-h-72 overflow-y-auto space-y-2">
          {isLoading && (
            <div className="py-6 text-center text-xs text-muted-foreground">Loading...</div>
          )}

          {!isLoading && isError && (
            <div className="py-6 text-center text-xs text-destructive">Failed to load comments.</div>
          )}

          {!isLoading && !isError && entries.length === 0 && (
            <div className="py-6 text-center text-xs text-muted-foreground">
              No comments yet. Reply to start a conversation.
            </div>
          )}

          {!isLoading && !isError && entries.map((entry) => (
            <CommentBubble key={entry.id} entry={entry} orderId={order.id} />
          ))}
        </CardContent>
      </Card>

      <Dialog open={composerOpen} onOpenChange={setComposerOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold">Reply from shop</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <Label htmlFor="reply-message" className="text-xs">Message</Label>
            <Textarea
              id="reply-message"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Write your reply..."
              className="min-h-24 text-sm"
            />
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setComposerOpen(false)} disabled={isAdding} size="sm">
              Cancel
            </Button>
            <Button onClick={handleSubmit} disabled={isAdding} size="sm" className="gap-1">
              <Send className="h-3 w-3" />
              {isAdding ? 'Sending...' : 'Send'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

function CommentBubble({ entry, orderId }: { entry: OrderFeedbackEntry; orderId: string }) {
  const isCustomer = entry.kind === 'customer-comment';
  return (
    <div className="flex gap-1.5">
      <div className={cn(
        'mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[7px] font-bold',
        isCustomer ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground'
      )}>
        {isCustomer ? 'C' : 'S'}
      </div>
      <div className="flex-1 min-w-0">
        <div className={cn(
          'rounded-xl px-2.5 py-1.5 text-xs leading-relaxed',
          isCustomer
            ? 'bg-primary/5 text-foreground rounded-tl-sm'
            : 'bg-muted/50 text-foreground rounded-tr-sm'
        )}>
          <div className="flex items-center gap-1.5 mb-0.5">
            <span className="text-[10px] font-semibold text-foreground">{entry.author}</span>
            <span className="text-[9px] text-muted-foreground/60">
              {new Date(entry.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </span>
          </div>
          {entry.message}
        </div>
      </div>
    </div>
  );
}
