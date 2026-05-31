'use client';

import { useQuery } from '@tanstack/react-query';
import { Check, X, Loader2, Crown, Star } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { apiGet } from '@/lib/api';
import { formatCurrencyPKR } from '@/lib/formatters';

type PlanTier = {
  tier: string;
  label: string;
  description?: string;
  limits?: {
    maxBanners: number;
    maxMenuItems: number;
    maxCategories: number;
    maxInventoryItems: number;
    maxOrdersPerDay: number;
    maxTeamMembers: number;
  };
  pricing?: {
    monthly: number;
    yearly: number;
  };
  isRecommended?: boolean;
};

const TIER_ORDER = ['basic', 'pro', 'premium', 'custom'];

const TIER_LABELS: Record<string, string> = {
  basic: 'Basic',
  pro: 'Pro',
  premium: 'Premium',
  custom: 'Custom',
};

const TIER_DESCRIPTIONS: Record<string, string> = {
  basic: 'For small shops just getting started',
  pro: 'For growing restaurants',
  premium: 'For established high-volume businesses',
  custom: 'Tailored to enterprise needs',
};

const FEATURES = [
  { key: 'maxBanners', label: 'Banners' },
  { key: 'maxMenuItems', label: 'Menu Items' },
  { key: 'maxCategories', label: 'Categories' },
  { key: 'maxInventoryItems', label: 'Inventory Items' },
  { key: 'maxOrdersPerDay', label: 'Orders / Day' },
  { key: 'maxTeamMembers', label: 'Team Members' },
];

export default function PlansPage() {
  const { data: tiers, isLoading, isError } = useQuery<PlanTier[]>({
    queryKey: ['plan-tiers'],
    queryFn: () => apiGet<PlanTier[]>('/plans'),
    staleTime: 5 * 60 * 1000,
  });

  const sortedTiers = tiers
    ? [...tiers].sort((a, b) => TIER_ORDER.indexOf(a.tier) - TIER_ORDER.indexOf(b.tier))
    : [];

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
      ) : sortedTiers.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            No plans available
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {sortedTiers.map((tier) => (
              <Card key={tier.tier} className={`relative ${tier.tier === 'premium' ? 'border-primary shadow-lg' : ''}`}>
                {tier.tier === 'premium' && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                    <Badge className="bg-primary text-primary-foreground gap-1">
                      <Crown className="h-3 w-3" /> Recommended
                    </Badge>
                  </div>
                )}
                <CardHeader className="text-center pt-6">
                  <CardTitle className="text-xl">{TIER_LABELS[tier.tier] ?? tier.tier}</CardTitle>
                  <p className="text-sm text-muted-foreground">{TIER_DESCRIPTIONS[tier.tier] ?? tier.description ?? ''}</p>
                </CardHeader>
                <CardContent className="space-y-4">
                  {tier.pricing && (
                    <div className="text-center">
                      <p className="text-3xl font-bold">{formatCurrencyPKR(tier.pricing.monthly)}</p>
                      <p className="text-xs text-muted-foreground">/month</p>
                      {tier.pricing.yearly > 0 && (
                        <p className="text-xs text-muted-foreground mt-1">
                          {formatCurrencyPKR(tier.pricing.yearly)}/year
                        </p>
                      )}
                    </div>
                  )}

                  <div className="space-y-2 border-t pt-4">
                    {FEATURES.map((feature) => {
                      const value = (tier.limits as any)?.[feature.key];
                      return (
                        <div key={feature.key} className="flex items-center justify-between text-sm">
                          <span className="text-muted-foreground">{feature.label}</span>
                          <span className="font-medium">{value ?? '-'}</span>
                        </div>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>
            ))}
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
                      {sortedTiers.map((tier) => (
                        <th key={tier.tier} className="py-3 px-4 text-center">{TIER_LABELS[tier.tier] ?? tier.tier}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {FEATURES.map((feature) => (
                      <tr key={feature.key}>
                        <td className="py-3 pr-4 text-sm font-medium">{feature.label}</td>
                        {sortedTiers.map((tier) => {
                          const value = (tier.limits as any)?.[feature.key];
                          return (
                            <td key={tier.tier} className="py-3 px-4 text-center text-sm">
                              {value !== undefined ? value : '-'}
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
