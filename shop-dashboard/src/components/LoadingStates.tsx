'use client';

import { cn } from '@/lib/utils';
import { 
  ShoppingBag, 
  Utensils, 
  Package, 
  FileText,
  Loader2,
} from 'lucide-react';

type LoadingContext = 'orders' | 'menu' | 'inventory' | 'reports' | 'general';

interface ContextualLoadingProps {
  context: LoadingContext;
  count?: number;
  className?: string;
}

const LOADING_CONFIG: Record<LoadingContext, {
  label: string;
  sublabel: string;
  icon: React.ElementType;
  itemLabel: string;
}> = {
  orders: {
    label: 'Loading orders',
    sublabel: 'Syncing latest transactions',
    icon: ShoppingBag,
    itemLabel: 'order',
  },
  menu: {
    label: 'Loading menu',
    sublabel: 'Syncing catalog items',
    icon: Utensils,
    itemLabel: 'category',
  },
  inventory: {
    label: 'Loading inventory',
    sublabel: 'Syncing stock levels',
    icon: Package,
    itemLabel: 'item',
  },
  reports: {
    label: 'Loading reports',
    sublabel: 'Generating analytics',
    icon: FileText,
    itemLabel: 'report',
  },
  general: {
    label: 'Loading',
    sublabel: 'Please wait',
    icon: Loader2,
    itemLabel: 'item',
  },
};

export function ContextualLoading({ 
  context, 
  count = 5,
  className 
}: ContextualLoadingProps) {
  const config = LOADING_CONFIG[context];
  const Icon = config.icon;

  return (
    <div className={cn('space-y-4', className)}>
      {/* Header Skeleton */}
      <div className="flex items-center gap-3 mb-6">
        <div className="h-10 w-10 rounded-xl bg-muted animate-pulse" />
        <div className="space-y-2">
          <div className="h-4 w-32 bg-muted rounded animate-pulse" />
          <div className="h-3 w-24 bg-muted/50 rounded animate-pulse" />
        </div>
      </div>

      {/* Items Skeleton */}
      <div className="space-y-3">
        {Array.from({ length: count }).map((_, i) => (
          <div 
            key={i} 
            className="flex items-center gap-4 p-4 rounded-xl border border-border/50 bg-card/50"
          >
            <div className={cn(
              'h-10 w-10 rounded-lg bg-muted animate-pulse',
              context === 'orders' && 'bg-blue-500/10',
              context === 'menu' && 'bg-emerald-500/10',
              context === 'inventory' && 'bg-amber-500/10',
              context === 'reports' && 'bg-purple-500/10'
            )}>
              {i === 0 && (
                <div className="flex items-center justify-center h-full">
                  <Icon className="h-5 w-5 text-muted-foreground/50 animate-spin" />
                </div>
              )}
            </div>
            <div className="flex-1 space-y-2">
              <div className="h-4 w-3/4 bg-muted rounded animate-pulse" />
              <div className="h-3 w-1/2 bg-muted/50 rounded animate-pulse" />
            </div>
            <div className="h-8 w-20 bg-muted/50 rounded animate-pulse" />
          </div>
        ))}
      </div>

      {/* Loading indicator */}
      <div className="flex items-center justify-center gap-2 py-4 text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" />
        <span className="text-xs font-medium">{config.label}</span>
      </div>
    </div>
  );
}

export function InlineLoading({ 
  context, 
  className 
}: { 
  context: LoadingContext; 
  className?: string;
}) {
  const config = LOADING_CONFIG[context];

  return (
    <div className={cn(
      'flex items-center justify-center gap-2 py-8 text-muted-foreground',
      className
    )}>
      <Loader2 className="h-5 w-5 animate-spin" />
      <span className="text-sm font-medium">{config.label}</span>
      <span className="text-xs">— {config.sublabel}</span>
    </div>
  );
}

export function TableLoading({ 
  columns = 5, 
  rows = 5,
  className 
}: { 
  columns?: number; 
  rows?: number;
  className?: string;
}) {
  return (
    <div className={cn('space-y-px', className)}>
      {/* Header */}
      <div className="flex gap-4 p-4 bg-muted/30">
        {Array.from({ length: columns }).map((_, i) => (
          <div 
            key={i} 
            className="h-3 bg-muted rounded animate-pulse"
            style={{ width: `${100 / columns}%` }}
          />
        ))}
      </div>
      
      {/* Rows */}
      {Array.from({ length: rows }).map((_, rowIndex) => (
        <div 
          key={rowIndex} 
          className="flex gap-4 p-4 border-b border-border/50"
        >
          {Array.from({ length: columns }).map((_, colIndex) => (
            <div 
              key={colIndex} 
              className={cn(
                'h-4 bg-muted/50 rounded animate-pulse',
                colIndex === 0 && 'w-1/4',
                colIndex === columns - 1 && 'w-16'
              )}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

export function CardLoading({ 
  count = 4,
  className 
}: { 
  count?: number;
  className?: string;
}) {
  return (
    <div className={cn('grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4', className)}>
      {Array.from({ length: count }).map((_, i) => (
        <div 
          key={i} 
          className="p-6 rounded-2xl border border-border/50 bg-card space-y-3"
        >
          <div className="h-3 w-20 bg-muted rounded animate-pulse" />
          <div className="h-8 w-24 bg-muted rounded animate-pulse" />
          <div className="h-16 bg-muted/50 rounded animate-pulse" />
        </div>
      ))}
    </div>
  );
}