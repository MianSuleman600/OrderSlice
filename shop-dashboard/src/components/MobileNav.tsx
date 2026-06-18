'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import { useShop } from '@/src/features/auth/hooks/useShop';
import type { PlanFeatures } from '@/src/features/auth/hooks/useShop';
import {
  BarChart3,
  Grid3x3,
  LayoutDashboard,
  MoreHorizontal,
  Package,
  ShoppingBag,
  Utensils,
} from 'lucide-react';

interface NavItem {
  href: string;
  label: string;
  icon: React.ElementType;
  isMore?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { href: '/dashboard', label: 'Home', icon: LayoutDashboard },
  { href: '/dashboard/orders', label: 'Orders', icon: ShoppingBag },
  { href: '/dashboard/menu', label: 'Menu', icon: Utensils },
  { href: '/dashboard/tables', label: 'Tables', icon: Grid3x3 },
  { href: '/dashboard/reports', label: 'Reports', icon: BarChart3 },
  { href: '/dashboard/inventory', label: 'Stock', icon: Package },
  { href: '#more', label: 'More', icon: MoreHorizontal, isMore: true },
];

const FEATURE_GATES: Record<string, keyof PlanFeatures | null> = {
  '/dashboard/reports': 'advancedReports',
};

export function MobileNav({ onMoreClick }: { onMoreClick?: () => void }) {
  const pathname = usePathname();
  const { shop } = useShop();
  const features = shop?.planFeatures;

  const visibleItems = NAV_ITEMS.filter((item) => {
    if (item.isMore) return true;
    const gate = FEATURE_GATES[item.href];
    if (!gate) return true;
    return features?.[gate] ?? false;
  });

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 lg:hidden bg-background/95 backdrop-blur-xl border-t border-border" aria-label="Mobile navigation">
      <div className="flex items-center justify-around h-14 sm:h-16 px-1" role="list">
        {visibleItems.map((item) => {
          const Icon = item.icon;
          const isActive = !item.isMore && (
            item.href === '/dashboard'
              ? pathname === '/dashboard'
              : pathname.startsWith(item.href)
          );

          if (item.isMore) {
            return (
              <button
                key="more"
                type="button"
                role="listitem"
                aria-label="Open full menu"
                onClick={onMoreClick}
                className="flex flex-col items-center justify-center gap-0.5 px-2 py-1.5 rounded-xl transition-all min-w-[50px] sm:min-w-[60px] text-muted-foreground hover:text-foreground"
              >
                <div className="p-1 sm:p-1.5 rounded-lg transition-all text-muted-foreground">
                  <Icon className="h-4 w-4 sm:h-5 sm:w-5" strokeWidth={2} />
                </div>
                <span className="text-[8px] sm:text-[9px] font-bold sm:font-black uppercase tracking-wider text-muted-foreground">
                  More
                </span>
              </button>
            );
          }

          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive ? 'page' : undefined}
              role="listitem"
              className={cn(
                'flex flex-col items-center justify-center gap-0.5 px-2 py-1.5 rounded-xl transition-all min-w-[50px] sm:min-w-[60px]',
                isActive
                  ? 'text-primary'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              <div className={cn(
                'p-1 sm:p-1.5 rounded-lg transition-all',
                isActive
                  ? 'bg-primary/10 text-primary'
                  : 'text-muted-foreground'
              )}>
                <Icon className="h-4 w-4 sm:h-5 sm:w-5" strokeWidth={isActive ? 2.5 : 2} />
              </div>
              <span className={cn(
                'text-[8px] sm:text-[9px] font-bold sm:font-black uppercase tracking-wider',
                isActive ? 'text-primary' : 'text-muted-foreground'
              )}>
                {item.label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

export function MobileNavSpacer() {
  return <div className="h-16 sm:h-20 lg:hidden" />;
}