'use client';

import { formatDistanceToNow } from 'date-fns';
import {
  ShoppingBag,
  UtensilsCrossed,
  LogIn,
  Settings2,
  Activity,
  RefreshCw,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useActivityLog } from '../hooks/useActivityLog';
import type { ActivityEvent } from '../services/activityService';
import { cn } from '@/lib/utils';

function eventIcon(event: ActivityEvent) {
  switch (event.type) {
    case 'order':   return ShoppingBag;
    case 'menu':    return UtensilsCrossed;
    case 'auth':    return LogIn;
    case 'settings': return Settings2;
    default:        return Activity;
  }
}

function eventColor(event: ActivityEvent) {
  if (event.type === 'order') {
    if (event.action === 'cancelled') return 'text-destructive bg-destructive/10';
    if (event.action === 'delivered') return 'text-emerald-600 bg-emerald-500/10';
    return 'text-primary bg-primary/10';
  }
  if (event.type === 'auth') {
    return event.action === 'login.failed'
      ? 'text-amber-600 bg-amber-500/10'
      : 'text-sky-600 bg-sky-500/10';
  }
  if (event.type === 'menu') return 'text-violet-600 bg-violet-500/10';
  return 'text-muted-foreground bg-muted';
}

export function ActivityLogSection() {
  const { data: events = [], isLoading, error, refetch, isFetching } = useActivityLog(30);

  return (
    <div className="rounded-2xl border border-border/50 bg-card overflow-hidden">
      <div className="flex items-center justify-between px-6 py-4 border-b border-border/30">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-primary/10 flex items-center justify-center">
            <Activity className="w-4 h-4 text-primary" />
          </div>
          <div>
            <p className="text-sm font-black uppercase tracking-wider text-foreground">Activity Log</p>
            <p className="text-xs text-muted-foreground mt-0.5">Last 30 days</p>
          </div>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => refetch()}
          disabled={isFetching}
          className="rounded-xl text-muted-foreground hover:text-foreground"
        >
          <RefreshCw className={cn('w-3.5 h-3.5', isFetching && 'animate-spin')} />
        </Button>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-12 text-sm text-muted-foreground">
          Loading activity…
        </div>
      ) : error ? (
        <div className="flex items-center justify-center py-12 text-sm text-destructive">
          Failed to load activity log.
        </div>
      ) : events.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center px-6">
          <Activity className="w-10 h-10 text-muted-foreground/30 mb-3" />
          <p className="text-sm font-bold text-foreground">No recent activity</p>
          <p className="text-xs text-muted-foreground mt-1">Activity will appear here as your shop receives orders.</p>
        </div>
      ) : (
        <ul className="divide-y divide-border/30 max-h-[480px] overflow-y-auto">
          {events.map((event) => {
            const Icon = eventIcon(event);
            const colors = eventColor(event);
            const ago = formatDistanceToNow(new Date(event.createdAt), { addSuffix: true });

            return (
              <li key={event.id} className="flex items-start gap-4 px-6 py-4 hover:bg-muted/20 transition-colors">
                <div className={cn('w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5', colors)}>
                  <Icon className="w-4 h-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-foreground">{event.label}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">{ago}</p>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
