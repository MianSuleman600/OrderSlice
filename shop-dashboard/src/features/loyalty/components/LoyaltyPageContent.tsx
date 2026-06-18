'use client';

import { Award, Coins, TrendingUp, Users, Loader2 } from 'lucide-react';
import { format } from 'date-fns';
import { useLoyaltyStats, useLoyaltyCustomers } from '../hooks/useLoyalty';

function StatCard({ label, value, icon: Icon, sub }: {
  label: string;
  value: string | number;
  icon: React.ElementType;
  sub?: string;
}) {
  return (
    <article className="group rounded-2xl border border-border bg-card p-5 transition-all hover:shadow-md">
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 space-y-1 min-w-0">
          <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">{label}</p>
          <p className="text-2xl font-bold tracking-tight text-foreground tabular-nums">{value}</p>
          {sub && <p className="text-[11px] font-medium text-muted-foreground">{sub}</p>}
        </div>
        <div className="shrink-0 rounded-xl bg-primary/10 p-2.5 transition-transform group-hover:scale-105">
          <Icon className="h-5 w-5 text-primary" />
        </div>
      </div>
    </article>
  );
}

function tierBadgeClass(tier: string) {
  if (tier === 'platinum') return 'bg-purple-100 text-purple-700';
  if (tier === 'gold')     return 'bg-yellow-100 text-yellow-700';
  if (tier === 'silver')   return 'bg-gray-100 text-gray-600';
  return 'bg-orange-100 text-orange-600';
}

function getTier(totalEarned: number): string {
  if (totalEarned >= 2000) return 'platinum';
  if (totalEarned >= 1000) return 'gold';
  if (totalEarned >= 500)  return 'silver';
  return 'bronze';
}

export default function LoyaltyPageContent() {
  const { data: stats, isLoading: statsLoading } = useLoyaltyStats();
  const { data: customers, isLoading: custLoading } = useLoyaltyCustomers();

  const isLoading = statsLoading || custLoading;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-24">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Loyalty Program</h1>
        <p className="text-sm text-muted-foreground mt-1">Track your customer rewards and engagement</p>
      </div>

      {/* ── Stats ── */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard
          label="Total Members"
          value={stats?.totalAccounts ?? 0}
          icon={Users}
          sub="Customers enrolled"
        />
        <StatCard
          label="Points Issued"
          value={(stats?.totalPointsIssued ?? 0).toLocaleString()}
          icon={TrendingUp}
          sub="All time"
        />
        <StatCard
          label="Points Redeemed"
          value={(stats?.totalPointsRedeemed ?? 0).toLocaleString()}
          icon={Coins}
          sub="All time"
        />
        <StatCard
          label="Outstanding Points"
          value={(stats?.totalPointsOutstanding ?? 0).toLocaleString()}
          icon={Award}
          sub="Still in wallets"
        />
      </div>

      {/* ── Customer Table ── */}
      <div className="rounded-2xl border border-border bg-card shadow-sm overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b">
          <h2 className="font-semibold">Top Loyalty Members</h2>
          <p className="text-xs text-muted-foreground">{customers?.length ?? 0} members</p>
        </div>

        {!customers || customers.length === 0 ? (
          <div className="flex flex-col items-center py-16 text-muted-foreground">
            <Award className="h-10 w-10 mb-3 opacity-30" />
            <p className="text-sm">No loyalty members yet</p>
            <p className="text-xs mt-1">Points are awarded when orders are delivered</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/30 text-xs uppercase tracking-wider text-muted-foreground">
                  <th className="px-5 py-3 text-left">Customer</th>
                  <th className="px-5 py-3 text-left">Tier</th>
                  <th className="px-5 py-3 text-right">Balance</th>
                  <th className="px-5 py-3 text-right">Earned</th>
                  <th className="px-5 py-3 text-right">Redeemed</th>
                  <th className="px-5 py-3 text-left">Member Since</th>
                </tr>
              </thead>
              <tbody>
                {customers.map((c) => {
                  const tier = getTier(c.totalEarned);
                  return (
                    <tr key={c.id} className="border-b last:border-0 hover:bg-muted/20 transition-colors">
                      <td className="px-5 py-3">
                        <p className="font-medium">{c.customerName ?? 'Anonymous'}</p>
                        {c.customerEmail && (
                          <p className="text-xs text-muted-foreground">{c.customerEmail}</p>
                        )}
                      </td>
                      <td className="px-5 py-3">
                        <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium capitalize ${tierBadgeClass(tier)}`}>
                          {tier}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-right font-mono font-semibold text-primary">
                        {c.pointsBalance.toLocaleString()}
                      </td>
                      <td className="px-5 py-3 text-right font-mono text-muted-foreground">
                        {c.totalEarned.toLocaleString()}
                      </td>
                      <td className="px-5 py-3 text-right font-mono text-muted-foreground">
                        {c.totalRedeemed.toLocaleString()}
                      </td>
                      <td className="px-5 py-3 text-xs text-muted-foreground">
                        {format(new Date(c.createdAt), 'PP')}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ── Recent Transactions ── */}
      {stats && stats.recentTransactions.length > 0 && (
        <div className="rounded-2xl border border-border bg-card shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b">
            <h2 className="font-semibold">Recent Transactions</h2>
          </div>
          <div className="divide-y">
            {stats.recentTransactions.slice(0, 10).map((tx: any) => (
              <div key={tx.id} className="flex items-center justify-between px-5 py-3">
                <div>
                  <p className="text-sm font-medium capitalize">{tx.type?.replace('_', ' ')}</p>
                  <p className="text-xs text-muted-foreground">
                    {tx.CustomerLoyaltyAccount?.Customer?.profile?.user?.email ?? 'Customer'}
                  </p>
                </div>
                <div className="text-right">
                  <p className={`font-mono font-semibold ${tx.points > 0 ? 'text-green-600' : 'text-red-500'}`}>
                    {tx.points > 0 ? '+' : ''}{tx.points} pts
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {format(new Date(tx.createdAt), 'PP')}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
