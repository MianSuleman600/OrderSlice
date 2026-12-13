'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import Logo from '@/src/components/Logo';
import {
  Activity,
  BarChart3,
  Bell,
  Box,
  CreditCard,
  Gift,
  Grid3x3,
  Image as ImageIcon,
  LayoutDashboard,
  LifeBuoy,
  MessageSquareText,
  Percent,
  ReceiptText,
  Settings2,
  ShoppingBag,
  UtensilsCrossed,
  Wallet,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useShop, type PlanFeatures } from '@/src/features/auth/hooks/useShop';
import { useShopProfile } from '@/src/features/shop/hooks/useShopProfile';
import { useLiveNotifications } from '@/src/features/notifications/hooks/useLiveNotifications';

interface NavItem {
  href: string;
  label: string;
  icon: React.ElementType;
}

const NAV_ITEMS: NavItem[] = [
  { href: '/dashboard', label: 'Overview', icon: LayoutDashboard },
  { href: '/dashboard/orders', label: 'Live Orders', icon: ShoppingBag },
  { href: '/dashboard/comments', label: 'Comments', icon: MessageSquareText },
  { href: '/dashboard/menu', label: 'Menu Catalog', icon: UtensilsCrossed },
  { href: '/dashboard/tables', label: 'Tables', icon: Grid3x3 },
  { href: '/dashboard/banners', label: 'Promotions', icon: ImageIcon },
  { href: '/dashboard/deals', label: 'Deals', icon: Percent },
  { href: '/dashboard/notifications/send', label: 'Notify Customers', icon: Bell },
  { href: '/dashboard/inventory', label: 'Stock Levels', icon: Box },
  { href: '/dashboard/transactions', label: 'Ledger', icon: ReceiptText },
  { href: '/dashboard/billing', label: 'Billing', icon: Wallet },
  { href: '/dashboard/payments', label: 'Payments', icon: CreditCard },
  { href: '/dashboard/loyalty', label: 'Loyalty Program', icon: Gift },
  { href: '/dashboard/activity', label: 'Activity Log', icon: Activity },
  { href: '/dashboard/reports', label: 'Analytics', icon: BarChart3 },
  { href: '/dashboard/support', label: 'Support Desk', icon: LifeBuoy },
  { href: '/dashboard/settings', label: 'Settings', icon: Settings2 },
];

const FEATURE_GATES: Record<string, keyof PlanFeatures | null> = {
  '/dashboard/notifications/send': 'pushNotifications',
  '/dashboard/payments':           'onlinePayments',
  '/dashboard/reports':            'advancedReports',
  '/dashboard/loyalty':            'loyaltyProgram',
};

export default function DashboardSidebar() {
  const pathname = usePathname();
  const { shop } = useShop();
  const { profile, isLoading } = useShopProfile(shop?.id);
  const features = shop?.planFeatures;
  const { unreadCount } = useLiveNotifications(shop?.id);

  const visibleItems = NAV_ITEMS.filter((item) => {
    const gate = FEATURE_GATES[item.href];
    if (!gate) return true;
    return features?.[gate] ?? false;
  });

  const isAcceptingOrders = profile?.isAcceptingOrders ?? true;
  const statusLabel = isLoading
    ? 'Checking status'
    : isAcceptingOrders
      ? 'Accepting orders'
      : 'Orders paused';

  return (
    <div className="flex h-full flex-col select-none border-r border-border/50 bg-card">
      <div className="flex flex-col items-center border-b border-border/20 px-4 pb-6 pt-8">
        <div className="flex flex-col items-center gap-4">
          <Logo href="/dashboard" width={152} />
          <div className="inline-flex items-center gap-2 rounded-full border border-border bg-muted/30 px-3 py-1.5 text-[11px] font-black uppercase tracking-[0.18em] text-foreground">
              <span
                className={cn(
                  'h-2.5 w-2.5 rounded-full transition-colors',
                  isLoading && 'animate-pulse bg-muted-foreground/60',
                  !isLoading && isAcceptingOrders && 'bg-emerald-500 shadow-[0_0_0_4px_rgba(34,197,94,0.14)]',
                  !isLoading && !isAcceptingOrders && 'bg-amber-500 shadow-[0_0_0_4px_rgba(245,158,11,0.14)]'
                )}
              />
              <span>{statusLabel}</span>
          </div>
        </div>
      </div>

      <nav className="flex-1 space-y-1.5 overflow-y-auto p-4 pt-6 scrollbar-none" aria-label="Main navigation">
        {visibleItems.map((item) => {
          const Icon = item.icon;
          const isActive = item.href === '/dashboard' ? pathname === '/dashboard' : pathname.startsWith(item.href);

          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive ? 'page' : undefined}
              className={cn(
                'group relative flex items-center gap-3 rounded-xl px-4 py-3 transition-all duration-300',
                isActive
                  ? 'bg-primary/10 text-primary shadow-[0_0_20px_rgba(var(--primary),0.05)]'
                  : 'text-muted-foreground hover:bg-muted/50 hover:text-foreground',
              )}
            >
              {isActive && <div className="absolute left-0 h-6 w-1 rounded-r-full bg-primary" />}

              <Icon
                className={cn(
                  'h-5 w-5 shrink-0 transition-transform duration-300',
                  isActive ? 'scale-110' : 'group-hover:scale-110',
                )}
                strokeWidth={isActive ? 2.5 : 2}
              />

              <span
                className={cn(
                  'text-sm font-bold tracking-tight transition-all',
                  isActive ? 'translate-x-0.5' : 'group-hover:translate-x-0.5',
                )}
              >
                {item.label}
              </span>

              {item.href === '/dashboard' && unreadCount > 0 && (
                <div className="ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-destructive px-1.5 text-[10px] font-bold text-white shadow-sm">
                  {unreadCount > 99 ? '99+' : unreadCount}
                </div>
              )}

              {item.href === '/dashboard/orders' && (
                <div className="ml-auto flex items-center gap-1.5 rounded-full bg-primary/20 px-2 py-0.5">
                  <div className="h-1.5 w-1.5 animate-pulse rounded-full bg-primary" />
                  <span className="text-[9px] font-black uppercase tracking-tighter">Live</span>
                </div>
              )}

              {item.href === '/dashboard/comments' && (
                <div className="ml-auto rounded-full border border-primary/20 bg-primary/10 px-2 py-0.5 text-[9px] font-black uppercase tracking-tighter text-primary">
                  History
                </div>
              )}

              {item.href === '/dashboard/support' && (
                <div className="ml-auto rounded-full border border-primary/20 bg-primary/10 px-2 py-0.5 text-[9px] font-black uppercase tracking-tighter text-primary">
                  Open
                </div>
              )}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
