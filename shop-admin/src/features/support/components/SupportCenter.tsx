'use client';

import { useState } from 'react';
import { CheckCheck, ChevronDown, Clock3, Eye, LifeBuoy, ShieldCheck, Siren } from 'lucide-react';
import MetricCard from '@/components/admin/MetricCard';
import PageHeader from '@/components/admin/PageHeader';
import { LoadingInline } from '@/components/ui/loading';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useAdminSupport, useUpdateTicket } from '@/hooks/useAdminSupport';
import type { SupportTicket, SupportStatus, SupportPriority } from '@/hooks/useAdminSupport';

const QUEUE_GRID = 'lg:grid-cols-[minmax(0,2fr)_120px_110px_170px_170px_130px_140px]';

const STATUS_STYLES: Record<SupportStatus, string> = {
  open: 'bg-primary/10 text-primary border-primary/20',
  in_progress: 'bg-amber-500/10 text-amber-600 border-amber-500/20',
  resolved: 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20',
  closed: 'bg-muted text-muted-foreground border-border',
};

const PRIORITY_STYLES: Record<SupportPriority, string> = {
  high: 'bg-destructive/10 text-destructive border-destructive/20',
  medium: 'bg-amber-500/10 text-amber-600 border-amber-500/20',
  low: 'bg-muted text-muted-foreground border-border',
};

export default function SupportCenter() {
  const [page, setPage] = useState(1);
  const { data, isLoading, isError, refetch } = useAdminSupport(page);
  const updateTicketMutation = useUpdateTicket();
  const [selectedTicket, setSelectedTicket] = useState<SupportTicket | null>(null);

  const tickets = data?.tickets ?? [];
  const stats = data?.stats ?? { open: 0, inReview: 0, critical: 0, resolved: 0 };

  const updateTicketStatus = (ticketId: string, nextStatus: SupportStatus) => {
    updateTicketMutation.mutate({ ticketId, status: nextStatus });
  };

  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Support Queue"
        title="Support Center"
        description="View support issues from shops, update their status, and open only the complaint details in a modal."
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="Open Tickets" value={stats.open.toString()} helper="Still waiting on admin action" icon={LifeBuoy} />
        <MetricCard label="In Review" value={stats.inReview.toString()} helper="Being handled by the team now" icon={Clock3} />
        <MetricCard label="Critical" value={stats.critical.toString()} helper="High-priority unresolved issues" icon={Siren} />
        <MetricCard label="Resolved" value={stats.resolved.toString()} helper="Closed after admin confirmation" icon={ShieldCheck} />
      </div>

      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <div className="border-b border-border px-5 py-4">
          <h2 className="text-sm font-black uppercase tracking-widest text-muted-foreground">Ticket Queue</h2>
        </div>

        <div className={`${QUEUE_GRID} hidden gap-4 border-b border-border bg-muted/30 px-5 py-4 text-[10px] font-black uppercase tracking-widest text-muted-foreground lg:grid`}>
          <div className="text-left">Issue</div>
          <div className="text-center">Status</div>
          <div className="text-center">Priority</div>
          <div className="text-left">Shop Name</div>
          <div className="text-left">Sent By</div>
          <div className="text-center">Date / Time</div>
          <div className="text-center">Action</div>
        </div>

        <div className="divide-y divide-border/60">
          {isLoading ? (
            <div className="px-5 py-10 text-center">
              <LoadingInline label="Loading support tickets..." />
            </div>
          ) : isError ? (
            <div className="px-5 py-10 text-center text-sm text-destructive">
              Unable to load support tickets
              <Button variant="outline" onClick={() => void refetch()}>Retry</Button>
            </div>
          ) : tickets.length === 0 ? (
            <div className="px-5 py-10 text-center text-sm text-muted-foreground">
              No support tickets found.
            </div>
          ) : (
            tickets.map((ticket) => (
              <div key={ticket.id} className={`${QUEUE_GRID} grid gap-4 px-5 py-4 lg:items-center`}>
                <button
                  type="button"
                  onClick={() => setSelectedTicket(ticket)}
                  className="min-w-0 text-left transition-colors hover:text-primary"
                >
                  <p className="truncate text-sm font-bold text-foreground">{ticket.subject}</p>
                </button>

                <div className="flex justify-start lg:justify-center">
                  <span className={`rounded-lg border px-2.5 py-1 text-[10px] font-black uppercase tracking-tight ${STATUS_STYLES[ticket.status]}`}>
                    {ticket.status.replace('_', ' ')}
                  </span>
                </div>

                <div className="flex justify-start lg:justify-center">
                  <span className={`rounded-lg border px-2.5 py-1 text-[10px] font-black uppercase tracking-tight ${PRIORITY_STYLES[ticket.priority]}`}>
                    {ticket.priority}
                  </span>
                </div>

                <div className="truncate text-sm text-foreground">{ticket.shopName}</div>

                <div className="truncate text-sm text-foreground">{ticket.sentBy}</div>

                <div className="text-sm text-muted-foreground lg:text-center">
                  <p>{new Date(ticket.updatedAt).toLocaleDateString()}</p>
                  <p>{new Date(ticket.updatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>
                </div>

                <div className="flex justify-start lg:justify-center">
                  <TicketActions ticket={ticket} onUpdateStatus={updateTicketStatus} onOpenDetails={() => setSelectedTicket(ticket)} />
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {(page > 1 || (data?.pagination.totalPages ?? 0) > 1) && (
        <nav aria-label="Ticket pages" className="flex items-center justify-end gap-3 text-sm">
          <Button variant="outline" disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</Button>
          <span aria-live="polite">Page {page}{data && ` of ${data.pagination.totalPages} · ${data.pagination.total} tickets`}</span>
          <Button variant="outline" disabled={!data || page >= data.pagination.totalPages} onClick={() => setPage(page + 1)}>Next</Button>
        </nav>
      )}

      <Dialog open={Boolean(selectedTicket)} onOpenChange={(open) => !open && setSelectedTicket(null)}>
        <DialogContent className="max-w-xl rounded-3xl border-border p-0">
          {selectedTicket && (
            <>
              <div className="border-b border-border bg-muted/20 px-6 py-5">
                <DialogHeader>
                  <DialogTitle className="text-xl font-black tracking-tight">Complaint Details</DialogTitle>
                  <DialogDescription>{selectedTicket.subject}</DialogDescription>
                </DialogHeader>
              </div>

              <div className="px-6 py-6">
                <p className="text-sm leading-7 text-muted-foreground">{selectedTicket.message}</p>
              </div>

              <DialogFooter className="border-t border-border bg-muted/10 px-6 py-4">
                <Button variant="outline" onClick={() => setSelectedTicket(null)}>
                  Close
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}

function TicketActions({
  ticket,
  onUpdateStatus,
  onOpenDetails,
}: {
  ticket: SupportTicket;
  onUpdateStatus: (ticketId: string, nextStatus: SupportStatus) => void;
  onOpenDetails: () => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" className="gap-2">
          Actions
          <ChevronDown className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52">
        <DropdownMenuItem onClick={onOpenDetails}>
          <Eye className="h-4 w-4" />
          Open Complaint
        </DropdownMenuItem>
        {ticket.status === 'open' && (
          <DropdownMenuItem onClick={() => onUpdateStatus(ticket.id, 'in_progress')}>
            <Clock3 className="h-4 w-4" />
            Move To Review
          </DropdownMenuItem>
        )}
        {ticket.status === 'in_progress' && (
          <DropdownMenuItem onClick={() => onUpdateStatus(ticket.id, 'resolved')}>
            <CheckCheck className="h-4 w-4" />
            Mark Resolved
          </DropdownMenuItem>
        )}
        {ticket.status === 'resolved' && (
          <>
            <DropdownMenuItem onClick={() => onUpdateStatus(ticket.id, 'closed')}>
              <CheckCheck className="h-4 w-4" />
              Close Ticket
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => onUpdateStatus(ticket.id, 'in_progress')}>
              <Clock3 className="h-4 w-4" />
              Reopen Ticket
            </DropdownMenuItem>
          </>
        )}
        {ticket.status === 'closed' && (
          <DropdownMenuItem onClick={() => onUpdateStatus(ticket.id, 'in_progress')}>
            <Clock3 className="h-4 w-4" />
            Reopen Ticket
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
