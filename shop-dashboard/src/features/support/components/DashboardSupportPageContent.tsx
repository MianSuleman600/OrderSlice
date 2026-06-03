'use client';

import { useEffect, useState } from 'react';
import { toast } from 'react-hot-toast';
import { Clock3, LifeBuoy, MessageSquareText, Plus, Send, ShieldCheck, Ticket } from 'lucide-react';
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
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import { useShop } from '@/src/features/auth/hooks/useShop';
import { useSupportTickets } from '../hooks/useSupportTickets';
import type { SupportCategory, SupportPriority, SupportStatus } from '../types';

const CATEGORY_OPTIONS: { value: SupportCategory; label: string }[] = [
  { value: 'order_issue', label: 'Order issue' },
  { value: 'payment_issue', label: 'Payment issue' },
  { value: 'technical', label: 'Technical' },
  { value: 'account', label: 'Account' },
  { value: 'other', label: 'Other' },
];

const PRIORITY_OPTIONS: { value: SupportPriority; label: string }[] = [
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
];

const STATUS_FILTER_OPTIONS: { value: SupportStatus | 'all'; label: string }[] = [
  { value: 'all', label: 'All statuses' },
  { value: 'open', label: 'Open' },
  { value: 'in_progress', label: 'In progress' },
  { value: 'resolved', label: 'Resolved' },
  { value: 'closed', label: 'Closed' },
];

type DashboardSupportPageContentProps = {
  initialOrderId?: string;
  initialSubject?: string;
};

const STATUS_STYLES: Record<SupportStatus, string> = {
  open: 'bg-primary/10 text-primary border-primary/20',
  in_progress: 'bg-amber-500/10 text-amber-600 border-amber-500/20',
  resolved: 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20',
  closed: 'bg-muted text-muted-foreground border-border',
};

export default function DashboardSupportPageContent({
  initialOrderId = '',
  initialSubject = '',
}: DashboardSupportPageContentProps) {
  const { shop } = useShop();
  const [statusFilter, setStatusFilter] = useState<SupportStatus | 'all'>('all');
  const { tickets, stats, createTicketAsync, isCreating } = useSupportTickets(
    statusFilter === 'all' ? undefined : { status: statusFilter },
  );

  const defaultSubject = initialSubject || (initialOrderId ? `Issue with order ${initialOrderId}` : '');

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [subject, setSubject] = useState(defaultSubject);
  const [message, setMessage] = useState('');
  const [relatedOrderId, setRelatedOrderId] = useState(initialOrderId);
  const [category, setCategory] = useState<SupportCategory>(
    initialOrderId ? 'order_issue' : 'other',
  );
  const [priority, setPriority] = useState<SupportPriority>('medium');

  useEffect(() => {
    if (initialOrderId || initialSubject) {
      setIsDialogOpen(true);
    }
  }, [initialOrderId, initialSubject]);

  const resetForm = (next?: { orderId?: string; subject?: string }) => {
    const nextOrderId = next?.orderId ?? '';
    const nextSubject = next?.subject ?? (nextOrderId ? `Issue with order ${nextOrderId}` : '');

    setSubject(nextSubject);
    setMessage('');
    setRelatedOrderId(nextOrderId);
    setCategory(nextOrderId ? 'order_issue' : 'other');
    setPriority('medium');
  };

  const openTicketDialog = (next?: { orderId?: string; subject?: string }) => {
    resetForm(next);
    setIsDialogOpen(true);
  };

  const handleSubmit = async () => {
    if (!subject.trim() || !message.trim()) {
      toast.error('Add subject and details first.');
      return;
    }

    try {
      // The mutation owns the success/error toast — do not toast here, or the
      // user sees it twice.
      await createTicketAsync({
        subject,
        description: message,
        category,
        priority,
        ...(relatedOrderId.trim() ? { relatedOrderId: relatedOrderId.trim() } : {}),
      });
      setIsDialogOpen(false);
      resetForm();
    } catch {
      // Error toast is handled by the mutation's onError; keep the dialog open.
    }
  };

  return (
    <div className="space-y-6">
      <section className="rounded-[2rem] border border-border bg-card p-6 shadow-sm sm:p-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl space-y-3">
            <div className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-[11px] font-black uppercase tracking-[0.25em] text-primary">
              <LifeBuoy className="h-3.5 w-3.5" />
              Support
            </div>
            <div className="space-y-2">
              <h1 className="text-3xl font-black tracking-tight text-foreground sm:text-4xl">
                Raise an issue for admin.
              </h1>
              <p className="text-sm text-muted-foreground sm:text-base">
                Submit an issue and follow its status here.
              </p>
            </div>
          </div>

          <div className="flex flex-col items-stretch gap-3 sm:flex-row lg:flex-col lg:items-end">
            <Button onClick={() => openTicketDialog()} size="lg" className="gap-2 font-black uppercase tracking-[0.2em]">
              <Plus className="h-4 w-4" />
              New Issue
            </Button>
            <p className="text-xs text-muted-foreground lg:text-right">
              {stats.total} issue{stats.total === 1 ? '' : 's'} for {shop?.name || 'your shop'}
            </p>
          </div>
        </div>
      </section>

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total" value={stats.total} icon={Ticket} />
        <StatCard label="Open" value={stats.open} icon={MessageSquareText} />
        <StatCard label="In Review" value={stats.inProgress} icon={Clock3} />
        <StatCard label="Resolved" value={stats.resolved} icon={ShieldCheck} />
      </section>

      <Card className="rounded-[2rem] border-border shadow-sm">
        <CardHeader className="border-b border-border bg-muted/20 pb-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <CardTitle className="text-lg font-black tracking-tight">Issue history</CardTitle>
              <p className="text-sm text-muted-foreground">New issues appear at the top. Status updates from admin appear here.</p>
            </div>
            <Select
              value={statusFilter}
              onValueChange={(value) => setStatusFilter(value as SupportStatus | 'all')}
            >
              <SelectTrigger className="w-full sm:w-48">
                <SelectValue placeholder="Filter status" />
              </SelectTrigger>
              <SelectContent>
                {STATUS_FILTER_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent className="space-y-4 p-6">
          {tickets.map((ticket) => (
            <article key={ticket.id} className="rounded-2xl border border-border bg-background p-4 shadow-sm">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-black text-foreground">{ticket.subject}</p>
                    <Badge variant="outline" className={cn('capitalize', STATUS_STYLES[ticket.status])}>
                      {ticket.status.replace('_', ' ')}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {ticket.id}
                    {ticket.relatedOrderId ? ` - ${ticket.relatedOrderId}` : ''}
                  </p>
                </div>
                <div className="text-left text-[11px] font-bold text-muted-foreground sm:text-right">
                  <p>{new Date(ticket.updatedAt).toLocaleDateString()}</p>
                  <p>{new Date(ticket.updatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>
                </div>
              </div>
              <p className="mt-3 text-sm leading-6 text-muted-foreground">{ticket.description}</p>
            </article>
          ))}

          {tickets.length === 0 && (
            <div className="rounded-2xl border border-dashed border-border px-4 py-10 text-center text-sm text-muted-foreground">
              No issues yet.
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-2xl rounded-[2rem] border-border p-0">
          <div className="border-b border-border bg-muted/20 px-6 py-5">
            <DialogHeader>
              <DialogTitle className="text-xl font-black tracking-tight">Raise support issue</DialogTitle>
              <DialogDescription>
                Tell admin what is wrong. They will review it and update the status.
              </DialogDescription>
            </DialogHeader>
          </div>

          <div className="space-y-5 px-6 py-6">
            <div className="space-y-2">
              <Label htmlFor="support-subject">Subject</Label>
              <Input
                id="support-subject"
                value={subject}
                onChange={(event) => setSubject(event.target.value)}
                placeholder="Payment issue, dashboard issue, or shop issue"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="support-message">Details</Label>
              <Textarea
                id="support-message"
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                placeholder="Describe the issue clearly."
                className="min-h-32"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Category</Label>
                <Select value={category} onValueChange={(value) => setCategory(value as SupportCategory)}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select category" />
                  </SelectTrigger>
                  <SelectContent>
                    {CATEGORY_OPTIONS.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Priority</Label>
                <Select value={priority} onValueChange={(value) => setPriority(value as SupportPriority)}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select priority" />
                  </SelectTrigger>
                  <SelectContent>
                    {PRIORITY_OPTIONS.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="support-order">Related order ID (optional)</Label>
              <Input
                id="support-order"
                value={relatedOrderId}
                onChange={(event) => setRelatedOrderId(event.target.value)}
                placeholder="Order UUID this issue relates to"
              />
            </div>
          </div>

          <DialogFooter className="border-t border-border bg-muted/10 px-6 py-4">
            <Button variant="outline" onClick={() => setIsDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSubmit} disabled={isCreating} className="gap-2 font-black uppercase tracking-[0.2em]">
              <Send className="h-4 w-4" />
              {isCreating ? 'Submitting...' : 'Submit'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function StatCard({ label, value, icon: Icon }: { label: string; value: number; icon: typeof LifeBuoy }) {
  return (
    <div className="rounded-2xl border border-border bg-card px-4 py-4 shadow-sm">
      <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.25em] text-muted-foreground">
        <Icon className="h-3.5 w-3.5 text-primary" />
        {label}
      </div>
      <p className="mt-3 text-2xl font-black text-foreground">{value}</p>
    </div>
  );
}
