'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  Users,
  Mail,
  Building2,
  Settings2,
  User,
  DollarSign,
  ShoppingCart,
  Landmark,
  ChartColumnIncreasing,
  LifeBuoy,
  CreditCard,
  ScrollText,
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface NavItem {
  href: string;
  label: string;
  icon: React.ElementType;
}

const NAV_ITEMS: NavItem[] = [
  { href: '/', label: 'Overview', icon: LayoutDashboard },
  { href: '/leads', label: 'Leads', icon: Users },
  { href: '/invitations', label: 'Invitations', icon: Mail },
  { href: '/shops', label: 'Shops', icon: Building2 },
  { href: '/orders', label: 'Orders', icon: ShoppingCart },
  { href: '/finance', label: 'Finance', icon: Landmark },
  { href: '/commission', label: 'Commission', icon: DollarSign },
  { href: '/reports', label: 'Reports', icon: ChartColumnIncreasing },
  { href: '/support', label: 'Support', icon: LifeBuoy },
  { href: '/payments', label: 'Payments', icon: CreditCard },
  { href: '/audit', label: 'Audit Log', icon: ScrollText },
  { href: '/profile', label: 'Profile', icon: User },
  { href: '/settings', label: 'Settings', icon: Settings2 },
];

export default function AdminSidebar() {
  const pathname = usePathname();

  return (
    <div className="flex flex-col h-full bg-card border-r border-border/50 select-none">
      <div className="pt-8 pb-6 px-4 flex flex-col items-center border-b border-border/20">
        <Link href="/" className="group flex flex-col items-center transition-transform active:scale-95">
          <h2 className="text-xl font-black tracking-tighter text-foreground leading-none flex items-baseline gap-0.5">
            ORDER
            <span className="text-primary italic font-black">SLICE</span>
          </h2>
          <p className="text-xs text-muted-foreground font-medium">Admin Panel</p>
        </Link>
      </div>

      <nav className="flex-1 p-4 space-y-1.5 overflow-y-auto scrollbar-none pt-6">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = item.href === '/'
            ? pathname === '/'
            : pathname.startsWith(item.href);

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
              {isActive && (
                <div className="absolute left-0 w-1 h-6 bg-primary rounded-r-full" />
              )}

              <Icon className={cn(
                "w-5 h-5 shrink-0 transition-transform duration-300",
                isActive ? 'scale-110' : 'group-hover:scale-110'
              )} strokeWidth={isActive ? 2.5 : 2} />

              <span className={cn(
                "font-bold text-sm tracking-tight transition-all",
                isActive ? 'translate-x-0.5' : 'group-hover:translate-x-0.5'
              )}>
                {item.label}
              </span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}