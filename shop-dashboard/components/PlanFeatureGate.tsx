'use client';

import { useShop } from '@/src/features/auth/hooks/useShop';
import type { PlanFeatures } from '@/src/features/auth/hooks/useShop';

type FeatureKey = keyof PlanFeatures;

interface Props {
  feature: FeatureKey;
  fallback?: React.ReactNode;
  children: React.ReactNode;
}

export function PlanFeatureGate({ feature, fallback = null, children }: Props) {
  const { shop } = useShop();
  const enabled = shop?.planFeatures?.[feature] ?? false;

  if (!enabled) return <>{fallback}</>;
  return <>{children}</>;
}
