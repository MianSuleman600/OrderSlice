'use client';

import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { 
  ShoppingBag, 
  Utensils, 
  Package, 
  FileText, 
  Users, 
  TrendingUp,
  Search,
  Inbox,
  AlertCircle,
} from 'lucide-react';

type EmptyStateVariant = 'orders' | 'menu' | 'inventory' | 'reports' | 'customers' | 'search' | 'general' | 'error';

interface EmptyStateProps {
  variant: EmptyStateVariant;
  title?: string;
  description?: string;
  action?: {
    label: string;
    onClick: () => void;
  };
  className?: string;
}

const EMPTY_STATE_CONFIG: Record<EmptyStateVariant, {
  icon: React.ElementType;
  bgGradient: string;
  title: string;
  description: string;
}> = {
  orders: {
    icon: ShoppingBag,
    bgGradient: 'from-blue-500/10 to-blue-600/5',
    title: 'No orders yet',
    description: 'When customers place orders, they will appear here. Share your store to start receiving orders.',
  },
  menu: {
    icon: Utensils,
    bgGradient: 'from-emerald-500/10 to-emerald-600/5',
    title: 'Your menu is empty',
    description: 'Start by creating your first category, then add menu items to populate your store.',
  },
  inventory: {
    icon: Package,
    bgGradient: 'from-amber-500/10 to-amber-600/5',
    title: 'No inventory items',
    description: 'Add ingredients and supplies to track your stock levels and receive low-stock alerts.',
  },
  reports: {
    icon: FileText,
    bgGradient: 'from-purple-500/10 to-purple-600/5',
    title: 'No reports generated',
    description: 'Reports will be automatically generated based on your shop activity. Check back later.',
  },
  customers: {
    icon: Users,
    bgGradient: 'from-cyan-500/10 to-cyan-600/5',
    title: 'No customers yet',
    description: 'Customer information will appear here when they place their first order.',
  },
  search: {
    icon: Search,
    bgGradient: 'from-slate-500/10 to-slate-600/5',
    title: 'No results found',
    description: 'Try adjusting your search or filters to find what you\'re looking for.',
  },
  general: {
    icon: Inbox,
    bgGradient: 'from-slate-500/10 to-slate-600/5',
    title: 'Nothing here yet',
    description: 'This area is waiting for content. Check back later for updates.',
  },
  error: {
    icon: AlertCircle,
    bgGradient: 'from-red-500/10 to-red-600/5',
    title: 'Something went wrong',
    description: 'We encountered an error loading this content. Please try again.',
  },
};

export function EmptyState({ 
  variant, 
  title, 
  description, 
  action,
  className 
}: EmptyStateProps) {
  const config = EMPTY_STATE_CONFIG[variant];
  const Icon = config.icon;

  return (
    <div className={cn(
      'flex flex-col items-center justify-center py-16 px-4 text-center',
      'rounded-3xl border-2 border-dashed border-border/50 bg-gradient-to-b from-muted/30 to-muted/10',
      className
    )}>
      <div className={cn(
        'relative mb-6 flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-br',
        config.bgGradient
      )}>
        <Icon className="h-10 w-10 text-foreground/60" strokeWidth={1.5} />
        <div className={cn(
          'absolute -bottom-2 -right-2 h-6 w-6 rounded-full border-4 border-background bg-emerald-500',
          variant === 'error' && 'bg-red-500'
        )} />
      </div>

      <h3 className="mb-2 text-lg font-bold text-foreground">
        {title || config.title}
      </h3>
      
      <p className="mb-6 max-w-sm text-sm text-muted-foreground leading-relaxed">
        {description || config.description}
      </p>

      {action && (
        <Button 
          onClick={action.onClick}
          className="gap-2 rounded-xl font-bold"
        >
          {action.label}
        </Button>
      )}
    </div>
  );
}

export function CompactEmptyState({ 
  variant, 
  className 
}: { 
  variant: Exclude<EmptyStateVariant, 'error'>;
  className?: string;
}) {
  const config = EMPTY_STATE_CONFIG[variant];
  const Icon = config.icon;

  return (
    <div className={cn(
      'flex flex-col items-center justify-center py-8 text-center',
      className
    )}>
      <Icon className="h-8 w-8 text-muted-foreground/40 mb-3" strokeWidth={1.5} />
      <p className="text-sm font-medium text-muted-foreground">
        {config.title}
      </p>
    </div>
  );
}