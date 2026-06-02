'use client';

import { useQuery } from '@tanstack/react-query';
import { Loader2, Crown } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { apiGet } from '@/lib/api';
import { formatCurrencyPKR } from '@/lib/formatters';

type PlanDef = {
  id: string;
  name: string;
  description: string;
  popular: boolean;
  priority: number;
  monthlyPrice: number;
  yearlyPrice: number;
  lifetimePrice: number;
  currency: string;
  monthlyOrderLimit: number;
  maxBanners: number;
  maxMenuItems: number;
  maxCategories: number;
  maxInventoryItems: number;
  maxOrdersPerDay: number;
  maxTeamMembers: number;
  pushNotifications: boolean;
  onlinePayments: boolean;
  advancedReports: boolean;
  loyaltyProgram: boolean;
};

const FEATURES: { key: keyof PlanDef; label: string }[] = [
  { key: 'maxBanners', label: 'Banners' },
  { key: 'maxMenuItems', label: 'Menu Items' },
  { key: 'maxCategories', label: 'Categories' },
  { key: 'maxInventoryItems', label: 'Inventory Items' },
  { key: 'maxOrdersPerDay', label: 'Orders / Day' },
  { key: 'maxTeamMembers', label: 'Team Members' },
];

export default function PlansPage() {
  const { data: plans, isLoading, isError } = useQuery<PlanDef[]>({
    queryKey: ['plan-definitions'],
    queryFn: () => apiGet<PlanDef[]>('/plans/definitions'),
    staleTime: 5 * 60 * 1000,
  });

  const sorted = plans ? [...plans].sort((a, b) => a.priority - b.priority) : [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Plan Comparison</h1>
        <p className="text-muted-foreground">Compare all available plan tiers and their features</p>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : isError ? (
        <Card>
          <CardContent className="py-12 text-center text-destructive">
            Failed to load plan data
          </CardContent>
        </Card>
      ) : sorted.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            No plans available
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {sorted.map((plan) => {
              const displayPrice = plan.monthlyPrice > 0 ? plan.monthlyPrice
                : plan.yearlyPrice > 0 ? plan.yearlyPrice
                : plan.lifetimePrice;
              return (
                <Card key={plan.id} className={`relative ${plan.popular ? 'border-primary shadow-lg' : ''}`}>
                  {plan.popular && (
                    <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                      <Badge className="bg-primary text-primary-foreground gap-1">
                        <Crown className="h-3 w-3" /> Recommended
                      </Badge>
                    </div>
                  )}
                  <CardHeader className="text-center pt-6">
                    <CardTitle className="text-xl">{plan.name}</CardTitle>
                    <p className="text-sm text-muted-foreground">{plan.description}</p>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="text-center">
                      <p className="text-3xl font-bold">{formatCurrencyPKR(displayPrice)}</p>
                      {plan.monthlyPrice > 0 && (
                        <p className="text-xs text-muted-foreground">/month</p>
                      )}
                      {plan.yearlyPrice > 0 && (
                        <p className="text-xs text-muted-foreground mt-1">
                          {formatCurrencyPKR(plan.yearlyPrice)}/year
                        </p>
                      )}
                    </div>

                    <div className="space-y-2 border-t pt-4">
                      {FEATURES.map((feature) => {
                        const value = plan[feature.key];
                        return (
                          <div key={feature.key} className="flex items-center justify-between text-sm">
                            <span className="text-muted-foreground">{feature.label}</span>
                            <span className="font-medium">{value === -1 ? '∞' : value}</span>
                          </div>
                        );
                      })}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Feature Comparison Table</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[600px]">
                  <thead>
                    <tr className="border-b text-left text-sm font-medium text-muted-foreground">
                      <th className="py-3 pr-4">Feature</th>
                      {sorted.map((plan) => (
                        <th key={plan.id} className="py-3 px-4 text-center">{plan.name}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {FEATURES.map((feature) => (
                      <tr key={feature.key}>
                        <td className="py-3 pr-4 text-sm font-medium">{feature.label}</td>
                        {sorted.map((plan) => {
                          const val = plan[feature.key];
                          return (
                            <td key={plan.id} className="py-3 px-4 text-center text-sm">
                              {val === -1 ? '∞' : val}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
