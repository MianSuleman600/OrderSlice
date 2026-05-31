'use client';

import Link from 'next/link';
import { formatDistanceToNowStrict, parseISO } from 'date-fns';
import { AlertTriangle, ArrowRight, CheckCheck, PackageSearch, PauseCircle, ShieldCheck, Siren } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useAcknowledgeAdminAlert, useResolveAdminAlert } from '@/hooks/useAdminAlerts';
import { useOverview } from '@/hooks/useOverview';

function getAlertIcon(type: 'stuck_order' | 'low_stock' | 'orders_paused') {
  switch (type) {
    case 'stuck_order':
      return Siren;
    case 'low_stock':
      return PackageSearch;
    default:
      return PauseCircle;
  }
}

function getAlertBadgeVariant(severity: 'medium' | 'high') {
  return severity === 'high' ? 'destructive' : 'secondary';
}

function getAlertActiveTimestamp(alert: {
  firstTriggeredAt?: string;
  lastTriggeredAt?: string;
  createdAt?: string;
}) {
  return alert.firstTriggeredAt ?? alert.lastTriggeredAt ?? alert.createdAt ?? null;
}

function getAlertUpdatedTimestamp(alert: {
  lastTriggeredAt?: string;
  firstTriggeredAt?: string;
  createdAt?: string;
}) {
  return alert.lastTriggeredAt ?? alert.firstTriggeredAt ?? alert.createdAt ?? null;
}

export default function OperationalHealthPanel() {
  const { data, isLoading } = useOverview();
  const acknowledgeAlert = useAcknowledgeAdminAlert();
  const resolveAlert = useResolveAdminAlert();

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Shop Health</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-72 animate-pulse rounded-xl bg-muted" />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Alerts</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-72 animate-pulse rounded-xl bg-muted" />
          </CardContent>
        </Card>
      </div>
    );
  }

  const summary = data?.healthSummary;
  const shopHealth = data?.shopHealth ?? [];
  const alerts = data?.alerts ?? [];

  return (
    <div className="space-y-6">
      <Card className="shadow-[0_12px_30px_rgba(0,0,0,0.05)]">
        <CardHeader className="space-y-4">
          <div className="space-y-1">
            <CardTitle className="text-lg sm:text-xl">Operational Health</CardTitle>
            <p className="text-sm text-muted-foreground">
              Watch for paused order intake, low-stock pressure, and fulfillment risk across shops.
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-border/70 bg-muted/30 p-4">
              <p className="text-xs font-medium uppercase tracking-[0.2em] text-muted-foreground">Weekly Success</p>
              <p className="mt-2 text-2xl font-semibold">{summary?.weekSuccessRate ?? 0}%</p>
              <p className="mt-1 text-sm text-muted-foreground">
                {summary?.weekCancellationRate ?? 0}% cancelled this week
              </p>
            </div>
            <div className="rounded-2xl border border-border/70 bg-muted/30 p-4">
              <p className="text-xs font-medium uppercase tracking-[0.2em] text-muted-foreground">Low Stock</p>
              <p className="mt-2 text-2xl font-semibold">{summary?.shopsWithLowStock ?? 0}</p>
              <p className="mt-1 text-sm text-muted-foreground">Shops currently below reorder point</p>
            </div>
            <div className="rounded-2xl border border-border/70 bg-muted/30 p-4">
              <p className="text-xs font-medium uppercase tracking-[0.2em] text-muted-foreground">Support Risk</p>
              <p className="mt-2 text-2xl font-semibold">{summary?.shopsWithStuckOrders ?? 0}</p>
              <p className="mt-1 text-sm text-muted-foreground">Shops with stuck orders right now</p>
            </div>
          </div>
        </CardHeader>

        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Shop</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Today</TableHead>
                <TableHead>Live</TableHead>
                <TableHead>Risk</TableHead>
                <TableHead>Success</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {shopHealth.map((shop) => (
                <TableRow key={shop.shopId}>
                  <TableCell className="whitespace-normal">
                    <div className="font-medium">{shop.shopName}</div>
                    <div className="text-xs text-muted-foreground capitalize">{shop.status}</div>
                  </TableCell>
                  <TableCell>
                    <Badge variant={shop.isAcceptingOrders ? 'default' : 'secondary'}>
                      {shop.isAcceptingOrders ? 'Accepting' : 'Paused'}
                    </Badge>
                  </TableCell>
                  <TableCell>{shop.todaysOrders}</TableCell>
                  <TableCell>{shop.liveOrders}</TableCell>
                  <TableCell className="whitespace-normal">
                    <div className="flex flex-wrap gap-2">
                      {shop.stuckOrders > 0 ? (
                        <Badge variant="destructive">{shop.stuckOrders} stuck</Badge>
                      ) : null}
                      {shop.lowStockAlerts > 0 ? (
                        <Badge variant="secondary">{shop.lowStockAlerts} low stock</Badge>
                      ) : null}
                      {shop.stuckOrders === 0 && shop.lowStockAlerts === 0 ? (
                        <Badge variant="outline" className="gap-1">
                          <ShieldCheck className="h-3 w-3" />
                          Stable
                        </Badge>
                      ) : null}
                    </div>
                  </TableCell>
                  <TableCell>{shop.successRate}%</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card className="shadow-[0_12px_30px_rgba(0,0,0,0.05)]">
        <CardHeader>
          <CardTitle className="text-lg sm:text-xl">Priority Alerts</CardTitle>
          <p className="text-sm text-muted-foreground">
            Actionable warnings that need follow-up from support or operations.
          </p>
        </CardHeader>
        <CardContent className="grid gap-3 lg:grid-cols-2">
          {alerts.length ? (
            alerts.map((alert) => {
              const Icon = getAlertIcon(alert.type);
              const activeTimestamp = getAlertActiveTimestamp(alert);
              const updatedTimestamp = getAlertUpdatedTimestamp(alert);

              return (
                <Link
                  key={alert.id}
                  href={alert.href}
                  className="block rounded-2xl border border-border/70 bg-card/80 p-4 transition hover:border-primary/30 hover:bg-muted/20"
                >
                  <div className="flex items-start gap-3">
                    <div className="rounded-xl bg-muted p-2 text-primary">
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-medium">{alert.title}</p>
                        <Badge variant={getAlertBadgeVariant(alert.severity)}>
                          {alert.severity === 'high' ? 'High' : 'Medium'}
                        </Badge>
                      </div>
                      <p className="text-sm text-muted-foreground">{alert.shopName}</p>
                      <p className="text-sm text-foreground/90">{alert.message}</p>
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant={alert.status === 'acknowledged' ? 'outline' : 'secondary'}>
                          {alert.status === 'acknowledged' ? 'Acknowledged' : 'Open'}
                        </Badge>
                        {activeTimestamp ? (
                          <span className="text-xs text-muted-foreground">
                            Active {formatDistanceToNowStrict(parseISO(activeTimestamp), { addSuffix: true })}
                          </span>
                        ) : null}
                      </div>
                      <div className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
                        <span>
                          {updatedTimestamp
                            ? `Updated ${formatDistanceToNowStrict(parseISO(updatedTimestamp), { addSuffix: true })}`
                            : 'Recently updated'}
                        </span>
                        <span className="inline-flex items-center gap-1 text-primary">
                          Open
                          <ArrowRight className="h-3.5 w-3.5" />
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-2 pt-1">
                        {alert.status === 'open' ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="h-8 rounded-full"
                            disabled={acknowledgeAlert.isPending}
                            onClick={(event) => {
                              event.preventDefault();
                              event.stopPropagation();
                              acknowledgeAlert.mutate({ alertId: alert.id });
                            }}
                          >
                            <CheckCheck className="mr-1.5 h-3.5 w-3.5" />
                            Acknowledge
                          </Button>
                        ) : null}
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          className="h-8 rounded-full text-muted-foreground hover:text-foreground"
                          disabled={resolveAlert.isPending}
                          onClick={(event) => {
                            event.preventDefault();
                            event.stopPropagation();
                            resolveAlert.mutate({ alertId: alert.id });
                          }}
                        >
                          Resolve
                        </Button>
                      </div>
                    </div>
                  </div>
                </Link>
              );
            })
          ) : (
            <div className="rounded-2xl border border-dashed border-border/70 p-6 text-center">
              <AlertTriangle className="mx-auto mb-3 h-5 w-5 text-muted-foreground" />
              <p className="font-medium">No urgent alerts</p>
              <p className="text-sm text-muted-foreground">
                Shops are operating normally right now.
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
