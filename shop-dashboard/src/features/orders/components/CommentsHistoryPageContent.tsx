'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { CalendarDays, ChevronDown, MessageSquareText, Search, X } from 'lucide-react';
import { useOrderFeedbackHistory } from '../hooks/useOrderFeedback';
import type { OrderFeedbackEntry } from '../types/orderFeedback';
import { cn } from '@/lib/utils';
import { Input } from '@/components/ui/input';

type FilterKey = 'today' | 'last-7-days' | 'this-month' | 'lifetime';

type Thread = {
  root: OrderFeedbackEntry;
  replies: OrderFeedbackEntry[];
};

const FILTER_LABELS: Record<FilterKey, string> = {
  today: 'Today',
  'last-7-days': 'Last 7 Days',
  'this-month': 'This Month',
  lifetime: 'Lifetime',
};

export default function CommentsHistoryPageContent() {
  const { entries, feedbackCount, isLoading, isError } = useOrderFeedbackHistory();
  const [activeFilter, setActiveFilter] = useState<FilterKey>('today');
  const [searchQuery, setSearchQuery] = useState('');

  const filterCounts = useMemo(() => {
    return {
      today: entries.filter((entry) => matchesFilter(entry.createdAt, 'today')).length,
      'last-7-days': entries.filter((entry) => matchesFilter(entry.createdAt, 'last-7-days')).length,
      'this-month': entries.filter((entry) => matchesFilter(entry.createdAt, 'this-month')).length,
      lifetime: entries.filter((entry) => matchesFilter(entry.createdAt, 'lifetime')).length,
    } satisfies Record<FilterKey, number>;
  }, [entries]);

  const filteredEntries = useMemo(
    () => entries.filter((entry) => {
      if (!matchesFilter(entry.createdAt, activeFilter)) return false;
      if (!searchQuery) return true;
      const q = searchQuery.toLowerCase();
      return entry.message.toLowerCase().includes(q)
        || entry.author.toLowerCase().includes(q)
        || entry.orderId.toLowerCase().includes(q);
    }),
    [entries, activeFilter, searchQuery],
  );

  const groupedThreads = useMemo(() => {
    const roots = filteredEntries.filter((entry) => !entry.parentId);
    const replies = new Map<string, OrderFeedbackEntry[]>();

    for (const entry of filteredEntries) {
      if (!entry.parentId) continue;
      const list = replies.get(entry.parentId) ?? [];
      list.push(entry);
      replies.set(entry.parentId, list);
    }

    const byOrder = new Map<string, Thread[]>();
    for (const root of roots) {
      const thread: Thread = {
        root,
        replies: replies.get(root.id) ?? [],
      };
      const list = byOrder.get(root.orderId) ?? [];
      list.push(thread);
      byOrder.set(root.orderId, list);
    }

    return [...byOrder.entries()]
      .map(([orderId, threads]) => ({
        orderId,
        order: null,
        threads: threads.sort(
          (left, right) =>
            new Date(right.root.createdAt).getTime() - new Date(left.root.createdAt).getTime(),
        ),
      }))
      .sort((left, right) => {
        const leftTime = new Date(left.threads[0]?.root.createdAt ?? 0).getTime();
        const rightTime = new Date(right.threads[0]?.root.createdAt ?? 0).getTime();
        return rightTime - leftTime;
      });
  }, [filteredEntries]);

  return (
    <div className="space-y-6">
      <section className="rounded-[2rem] border border-border bg-card p-6 shadow-sm sm:p-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl space-y-3">
            <div className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-[11px] font-black uppercase tracking-[0.25em] text-primary">
              <MessageSquareText className="h-3.5 w-3.5" />
              Comments
            </div>
            <div className="space-y-2">
              <h1 className="text-3xl font-black tracking-tight text-foreground sm:text-4xl">
                Comment history
              </h1>
              <p className="text-sm text-muted-foreground sm:text-base">
                Review customer and shop comments by order.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:w-auto">
            <StatCard label="Total" value={feedbackCount} icon={MessageSquareText} />
            <StatCard label="Today" value={filterCounts.today} icon={CalendarDays} />
          </div>
        </div>
      </section>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search by message, author, or order ID..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="pl-9 h-10 text-sm"
        />
        {searchQuery && (
          <button
            onClick={() => setSearchQuery('')}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      <Card className="rounded-[2rem] border-border shadow-sm">
        <CardHeader className="flex flex-row items-center justify-between gap-4 border-b border-border bg-muted/20 pb-4">
          <div>
            <CardTitle className="text-lg font-black tracking-tight">Comment history</CardTitle>
            <p className="mt-1 text-sm text-muted-foreground">{FILTER_LABELS[activeFilter]}: {filterCounts[activeFilter]} comments</p>
          </div>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm" className="gap-2 font-bold">
                {FILTER_LABELS[activeFilter]}
                <ChevronDown className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56 font-bold">
              {(Object.keys(FILTER_LABELS) as FilterKey[]).map((key) => (
                <DropdownMenuItem key={key} onClick={() => setActiveFilter(key)} className="flex items-center justify-between gap-3">
                  <span>{FILTER_LABELS[key]}</span>
                  <span className="text-xs text-muted-foreground">{filterCounts[key]}</span>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </CardHeader>
        <CardContent className="space-y-4 p-6">
          {isLoading && (
            <div className="rounded-2xl border border-dashed border-border px-4 py-10 text-center text-sm text-muted-foreground">
              Loading comments…
            </div>
          )}

          {!isLoading && isError && (
            <div className="rounded-2xl border border-dashed border-destructive/40 bg-destructive/5 px-4 py-10 text-center text-sm text-destructive">
              Failed to load comment history. Please try again.
            </div>
          )}

          {!isLoading && !isError && groupedThreads.map((group) => (
            <article key={group.orderId} className="rounded-2xl border border-border bg-background p-4 shadow-sm">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-black text-foreground">{group.orderId}</p>
                    <Badge variant="outline" className="border-border bg-muted text-muted-foreground">
                      {group.threads.length} thread{group.threads.length === 1 ? '' : 's'}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">Order feedback</p>
                </div>
                <Button asChild variant="outline" size="sm">
                  <Link href={`/dashboard/orders/${group.orderId}`}>Open Order</Link>
                </Button>
              </div>

              <div className="mt-4 space-y-4">
                {group.threads.map((thread) => (
                  <div key={thread.root.id} className="space-y-3 border-t border-border/60 pt-4 first:border-t-0 first:pt-0">
                    <CommentRow entry={thread.root} />
                    {thread.replies.length > 0 && (
                      <div className="space-y-3 border-l border-border pl-4 sm:pl-6">
                        {thread.replies.map((reply) => (
                          <CommentRow key={reply.id} entry={reply} isReply />
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </article>
          ))}

          {!isLoading && !isError && groupedThreads.length === 0 && (
            <div className="rounded-2xl border border-dashed border-border px-4 py-10 text-center text-sm text-muted-foreground">
              No comments found for this filter.
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function CommentRow({ entry, isReply = false }: { entry: OrderFeedbackEntry; isReply?: boolean }) {
  return (
    <div className={cn('space-y-2', isReply && 'rounded-xl bg-muted/10 p-3')}>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge
              variant="outline"
              className={cn(
                entry.kind === 'customer-comment'
                  ? 'border-primary/20 bg-primary/10 text-primary'
                  : 'border-border bg-muted text-muted-foreground',
              )}
            >
              {entry.kind === 'customer-comment' ? 'Customer' : 'Shop'}
            </Badge>
            <span className="text-sm font-black text-foreground">{entry.author}</span>
          </div>
          <p className="text-sm leading-6 text-muted-foreground">{entry.message}</p>
        </div>
        <div className="text-left text-[11px] font-bold text-muted-foreground sm:text-right">
          <p>{new Date(entry.createdAt).toLocaleDateString()}</p>
          <p>{new Date(entry.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>
        </div>
      </div>
    </div>
  );
}

function StatCard({ label, value, icon: Icon }: { label: string; value: number; icon: typeof MessageSquareText }) {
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

function matchesFilter(createdAt: string, filter: FilterKey) {
  const commentDate = new Date(createdAt);
  const now = new Date();

  if (filter === 'lifetime') return true;

  const today = startOfDay(now);
  const entryDay = startOfDay(commentDate);
  const diffDays = Math.floor((today.getTime() - entryDay.getTime()) / 86400000);

  if (filter === 'today') return diffDays === 0;
  if (filter === 'last-7-days') return diffDays >= 0 && diffDays < 7;
  if (filter === 'this-month') {
    return commentDate.getFullYear() === now.getFullYear() && commentDate.getMonth() === now.getMonth();
  }

  return true;
}

function startOfDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}