// src/features/dashboard/components/MetricsCards.tsx
'use client';

import SummaryCard from '@/src/features/home/components/SummaryCard';
import { AlertTriangle, DollarSign, ShoppingCart, Utensils, Users } from 'lucide-react';


export interface MetricItem {
  id: string;
  title: string;
  value: string | number;
  icon?: React.ReactNode;
  sparkline?: number[];
  trend?: {
    current: number;
    previous: number;
  };
  color?: 'default' | 'emerald' | 'amber' | 'red' | 'blue';
}

interface MetricsCardsProps {
  data: MetricItem[];
  onRefresh?: () => void;      
}

// Default icons mapped by title (fallback)
const getIconForTitle = (title: string) => {
  const lower = title.toLowerCase();
  if (lower.includes('revenue')) return <DollarSign className="h-5 w-5" />;
  if (lower.includes('order')) return <ShoppingCart className="h-5 w-5" />;
  if (lower.includes('inventory') || lower.includes('stock')) return <AlertTriangle className="h-5 w-5" />;
  if (lower.includes('menu')) return <Utensils className="h-5 w-5" />;
  if (lower.includes('staff')) return <Users className="h-5 w-5" />;
  return null;
};

export default function MetricsCards({ data }: MetricsCardsProps) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
      {data.map((item) => (
        <SummaryCard
          key={item.id}
          title={item.title}
          value={item.value}
          icon={item.icon || getIconForTitle(item.title)}
          sparkline={item.sparkline}
          trend={item.trend}
          color={item.color}
        />
      ))}
    </div>
  );
}


