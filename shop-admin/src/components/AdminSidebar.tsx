'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  BarChart3,
  Building2,
  CreditCard,
  LayoutDashboard,
  LifeBuoy,
  List,
  Mail,
  ReceiptText,
  ScrollText,
  ShoppingBag,
  Users,
  Wallet,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAdminNotifications } from '@/hooks/useAdminNotifications';

interface NavItem {
  href: string;
  label: string;
  icon: React.ElementType;
}

const NAV_ITEMS: NavItem[] = [
  { href: '/', label: 'Overview', icon: LayoutDashboard },
  { href: '/orders', label: 'Orders', icon: ShoppingBag },
  { href: '/finance', label: 'Finance', icon: ReceiptText },
  { href: '/payments', label: 'Payments', icon: Wallet },
  { href: '/reports', label: 'Reports', icon: BarChart3 },
  { href: '/leads', label: 'Leads', icon: Users },
  { href: '/invitations', label: 'Invitations', icon: Mail },
  { href: '/shops', label: 'Shops', icon: Building2 },
  { href: '/plans/manage',   label: 'Plans',         icon: List },
  { href: '/subscriptions', label: 'Subscriptions', icon: CreditCard },
  { href: '/support', label: 'Support', icon: LifeBuoy },
  { href: '/audit', label: 'Audit Log', icon: ScrollText },
];

export default function AdminSidebar() {
  const pathname = usePathname();
  const { data: notifications = [] } = useAdminNotifications();
  const unreadCount = notifications.filter((n) => !n.readAt).length;

  return (
    <div className="flex flex-col h-full bg-card border-r border-border/50 select-none">
      {/* Branded Logo Section */}
      <div className="pt-8 pb-6 px-4 flex flex-col items-center border-b border-border/20">
        <Link href="/" className="group flex flex-col items-center transition-transform active:scale-95">
          <h2 className="text-xl font-black tracking-tighter text-foreground leading-none flex items-baseline gap-0.5">
            ORDER
            <span className="text-primary italic font-black">SLICE</span>
          </h2>
          <p className="text-xs text-muted-foreground font-medium">Admin</p>
        </Link>
      </div>

      {/* Navigation */}
      <nav className="flex-1 p-4 space-y-1.5 overflow-y-auto scrollbar-none pt-6">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          // Segment-aware match avoids false positives (e.g. /orders matching
          // a future /ordersX route) — only exact or a true child path.
          const isActive = item.href === '/'
            ? pathname === '/'
            : pathname === item.href || pathname.startsWith(item.href + '/');

          // Show unread badge on Overview link
          const showBadge = item.href === '/' && unreadCount > 0;

          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "group relative flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-300",
                isActive
                  ? 'bg-primary/10 text-primary shadow-[0_0_20px_rgba(var(--primary),0.05)]'
                  : 'text-muted-foreground hover:bg-muted/50 hover:text-foreground'
              )}
            >
              {/* Active Indicator Bar */}
              {isActive && (
                <div className="absolute left-0 w-1 h-6 bg-primary rounded-r-full" />
              )}

              {/* Icon */}
              <Icon className={cn(
                "w-5 h-5 shrink-0 transition-transform duration-300",
                isActive ? 'scale-110' : 'group-hover:scale-110'
              )} strokeWidth={isActive ? 2.5 : 2} />

              {/* Label */}
              <span className={cn(
                "font-bold text-sm tracking-tight transition-all",
                isActive ? 'translate-x-0.5' : 'group-hover:translate-x-0.5'
              )}>
                {item.label}
              </span>

              {/* Unread notification badge */}
              {showBadge && (
                <span className="ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-destructive px-1.5 text-[10px] font-bold text-white shadow-sm">
                  {unreadCount > 99 ? '99+' : unreadCount}
                </span>
              )}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
