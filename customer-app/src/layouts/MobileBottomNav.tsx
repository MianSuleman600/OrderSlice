'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ShoppingBag } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useQuery } from '@tanstack/react-query';
import { cn } from '@/lib/utils';
import { useCart } from '@/src/providers/CartContext';
import { useCustomer } from '@/features/auth/hooks/useCustomer';
import { shopApi } from '@/features/shops/api/shopApi';
import { getNavLinks } from '@/src/config/navigation';

// Core customer flow tabs — the 4 slots around the floating Cart button.
// Stash is a future feature (no backend) and is intentionally excluded.
const LEFT_TABS = getNavLinks(['discover', 'orders']);
const RIGHT_TABS = getNavLinks(['saved', 'profile']);

const HIDDEN_PATHS = ['/login', '/register', '/verify', '/splash'];

// ─── Single tab button ────────────────────────────────────────────────────────

function NavTab({
  href,
  icon: Icon,
  label,
  isActive,
  badge,
}: {
  href: string;
  icon: React.ElementType;
  label: string;
  isActive: boolean;
  badge?: number;
}) {
  return (
    <Link href={href} className="group relative flex flex-col items-center gap-1 px-1" aria-label={label}>
      {/* Icon */}
      <motion.div
        animate={isActive ? { y: -1 } : { y: 0 }}
        transition={{ type: 'spring', stiffness: 400, damping: 28 }}
        className="relative flex items-center justify-center"
      >
        <Icon
          className={cn(
            'h-[22px] w-[22px] transition-colors duration-200',
            isActive
              ? 'text-primary'
              : 'text-muted-foreground group-hover:text-foreground',
          )}
          strokeWidth={isActive ? 2.5 : 2}
          aria-hidden
        />

        {/* Badge */}
        <AnimatePresence>
          {badge != null && badge > 0 && (
            <motion.span
              key="badge"
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0 }}
              transition={{ type: 'spring', stiffness: 500, damping: 30 }}
              className="absolute -right-1.5 -top-1 flex min-h-[16px] min-w-[16px] items-center justify-center rounded-full px-1 text-[9px] font-black ring-1.5 ring-card"
              style={{
                background: 'var(--color-primary)',
                color: 'var(--color-primary-foreground)',
              }}
            >
              {badge > 99 ? '99+' : badge}
            </motion.span>
          )}
        </AnimatePresence>

        {/* Active dot */}
        <AnimatePresence>
          {isActive && (
            <motion.span
              key="dot"
              initial={{ scale: 0, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 500, damping: 30 }}
              className="absolute -bottom-3 h-1 w-1 rounded-full bg-primary"
            />
          )}
        </AnimatePresence>
      </motion.div>

      {/* Label */}
      <span
        className={cn(
          'text-[11px] font-bold uppercase tracking-wide transition-colors duration-200',
          isActive ? 'text-primary' : 'text-muted-foreground',
        )}
      >
        {label}
      </span>
    </Link>
  );
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function MobileBottomNav() {
  const pathname = usePathname();
  const { cartCount } = useCart();
  const { isAuthenticated } = useCustomer();

  const { data: savedShops } = useQuery({
    queryKey: ['saved-shops'],
    queryFn: () => shopApi.getSavedShops(),
    enabled: isAuthenticated,
    staleTime: 60 * 1000,
  });

  const savedCount = Array.isArray(savedShops) ? savedShops.length : 0;

  if (HIDDEN_PATHS.some((p) => pathname.startsWith(p))) return null;

  function isActive(href: string) {
    return href === '/' ? pathname === '/' : pathname.startsWith(href);
  }

  return (
    <>
      {/* Spacer so page content clears the nav */}
      <div className="h-24 lg:hidden" aria-hidden />

      <nav
        className="fixed bottom-4 left-0 right-0 z-50 px-4 lg:hidden print:hidden"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        <div
          className="relative mx-auto flex max-w-sm items-center justify-between rounded-[28px] px-7 py-3"
          style={{
            background: 'var(--color-card)',
            border: '0.5px solid hsl(15 50% 90% / 0.8)',
            boxShadow:
              '0 20px 48px rgba(15,23,42,0.12), 0 4px 12px rgba(15,23,42,0.06)',
          }}
        >
          {/* Left tabs */}
          <div className="flex items-end gap-6">
            {LEFT_TABS.map((tab) => (
              <NavTab
                key={tab.href}
                href={tab.href}
                icon={tab.icon}
                label={tab.shortLabel}
                isActive={isActive(tab.href)}
              />
            ))}
          </div>

          {/* Floating cart (center, lifts above the pill) */}
          <Link
            href="/cart"
            className="absolute left-1/2 -top-6 -translate-x-1/2"
            aria-label={cartCount > 0 ? `Cart · ${cartCount} items` : 'Cart'}
          >
            <motion.div
              whileHover={{ scale: 1.07 }}
              whileTap={{ scale: 0.93 }}
              transition={{ type: 'spring', stiffness: 400, damping: 22 }}
              className="relative flex h-[58px] w-[58px] items-center justify-center rounded-[22px] text-primary-foreground"
              style={{
                background:
                  'linear-gradient(145deg, hsl(15 90% 58%), hsl(20 95% 52%))',
                boxShadow:
                  '0 14px 28px hsl(15 90% 55% / 0.38), 0 4px 10px hsl(15 90% 55% / 0.22), inset 0 1px 0 hsl(0 0% 100% / 0.22)',
              }}
            >
              <ShoppingBag className="h-[22px] w-[22px]" strokeWidth={2.5} />

              {/* Cart badge */}
              <AnimatePresence>
                {cartCount > 0 && (
                  <motion.div
                    key="badge"
                    initial={{ scale: 0, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 0, opacity: 0 }}
                    transition={{ type: 'spring', stiffness: 600, damping: 28 }}
                    className="absolute -right-1.5 -top-1.5 flex min-h-[18px] min-w-[18px] items-center justify-center rounded-full px-1 text-[10px] font-black ring-2 ring-card"
                    style={{
                      background: 'hsl(45 90% 58%)',
                      color: 'hsl(35 70% 18%)',
                    }}
                  >
                    {cartCount > 99 ? '99+' : cartCount}
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>

            {/* Cart label sits below the floating button */}
            <p className="mt-1.5 text-center text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
              Cart
            </p>
          </Link>

          {/* Right tabs */}
          <div className="flex items-end gap-6">
            {RIGHT_TABS.map((tab) => (
              <NavTab
                key={tab.href}
                href={tab.href}
                icon={tab.icon}
                label={tab.shortLabel}
                isActive={isActive(tab.href)}
                badge={tab.href === '/stash' ? savedCount : undefined}
              />
            ))}
          </div>
        </div>
      </nav>
    </>
  );
}