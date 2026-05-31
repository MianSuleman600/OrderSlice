'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { BanknoteArrowUp, TrendingUp, Users, Building2, ShieldAlert, PauseCircle } from 'lucide-react';
import { useOverview } from '@/hooks/useOverview';
import { formatCurrencyPKR } from '@/lib/formatters';

export default function OverviewCards() {
  const { data, isLoading } = useOverview();

  if (isLoading) {
    return (
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {[...Array(6)].map((_, i) => (
          <Card key={i}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Loading...</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-8 animate-pulse rounded bg-muted"></div>
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  const cards = [
    {
      title: 'Total Income',
      value: formatCurrencyPKR(data?.totalIncome),
      icon: BanknoteArrowUp,
      description: 'All time commissions',
    },
    {
      title: 'Daily Income',
      value: formatCurrencyPKR(data?.dailyIncome),
      icon: TrendingUp,
      description: 'Today in Pakistani rupees',
    },
    {
      title: 'Total Leads',
      value: data?.totalLeads || 0,
      icon: Users,
      description: 'Incoming leads',
    },
    {
      title: 'Active Shops',
      value: data?.activeShops || 0,
      icon: Building2,
      description: `${data?.activeOperationalShops || 0} shops accepting orders live`,
    },
    {
      title: 'Paused Intake',
      value: data?.pausedOrderIntakeShops || 0,
      icon: PauseCircle,
      description: 'Active shops with online orders paused',
    },
    {
      title: 'Stuck Orders',
      value: data?.healthSummary?.stuckOrders || 0,
      icon: ShieldAlert,
      description: 'Orders needing support attention',
    },
  ];

  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {cards.map((card) => (
        <Card key={card.title} className="min-w-0">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{card.title}</CardTitle>
            <card.icon className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="break-words text-xl font-bold sm:text-2xl">{card.value}</div>
            <p className="text-xs text-muted-foreground">{card.description}</p>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
