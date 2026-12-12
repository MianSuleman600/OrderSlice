'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { useQuery } from '@tanstack/react-query';
import { cn } from '@/lib/utils';
import { useCart } from '@/src/providers/CartContext';
import { useCustomer } from '@/features/auth/hooks/useCustomer';
import { shopApi } from '@/features/shops/api/shopApi';
import { UiIcon, type UiIconName } from '@/src/components/icons/UiIcon';

const LEFT_TABS: Array<{ href: string; icon: UiIconName; label: string }> = [
  { href: '/', icon: 'home', label: 'Home' },
  { href: '/orders', icon: 'watch', label: 'Orders' },
];

const RIGHT_TABS: Array<{ href: string; icon: UiIconName; label: string }> = [
  { href: '/stash', icon: 'heart', label: 'Saved' },
  { href: '/profile', icon: 'user', label: 'Profile' },
];

const HIDDEN_PATHS = ['/login', '/register', '/verify', '/splash'];

// ─── Single tab button ────────────────────────────────────────────────────────

function NavTab({
  href,
  icon,
  label,
  isActive,
  badge,
}: {
  href: string;
  icon: UiIconName;
  label: string;
  isActive: boolean;
  badge?: number;
}) {
  return (
    <Link href={href} className="group relative flex min-h-11 min-w-11 flex-col items-center justify-center gap-1 px-1.5" aria-label={label} aria-current={isActive ? 'page' : undefined}>
      <motion.div
        whileTap={{ scale: 0.88 }}
        animate={isActive ? { y: -1.5 } : { y: 0 }}
        transition={{ type: 'spring', stiffness: 420, damping: 28 }}
        className="relative flex items-center justify-center"
      >
        <UiIcon
          name={icon}
          filled={isActive && icon === 'heart'}
          className={cn(
            'h-[21px] w-[21px] transition-colors duration-200',
            isActive
              ? 'text-[#FF7622]'
              : 'text-[#646982] dark:text-muted-foreground group-hover:text-foreground',
          )}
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
              className="absolute -right-2 -top-1.5 flex min-h-[16px] min-w-[16px] items-center justify-center rounded-full bg-[#FF7622] px-1 text-[9px] font-extrabold text-white ring-2 ring-card"
            >
              {badge > 99 ? '99+' : badge}
            </motion.span>
          )}
        </AnimatePresence>

        {/* Active shared-layout pill */}
        {isActive && (
          <motion.span
            layoutId="bottom-nav-active-dot"
            transition={{ type: 'spring', stiffness: 450, damping: 30 }}
            className="absolute -bottom-2.5 h-1 w-4 rounded-full bg-[#FF7622]"
          />
        )}
      </motion.div>

      <span
        className={cn(
          'text-[10px] font-bold uppercase tracking-wider transition-colors duration-200',
          isActive ? 'text-[#FF7622]' : 'text-[#646982] dark:text-muted-foreground',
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
    return pathname === href || (href !== '/' && pathname.startsWith(`${href}/`));
  }

  return (
    <>
      <div className="h-24 lg:hidden" aria-hidden />

      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-3.5 left-0 right-0 z-50 px-4 lg:hidden print:hidden"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        <div
          className="relative mx-auto flex max-w-sm items-center justify-between rounded-[28px] bg-card/95 backdrop-blur-lg px-6 py-3 border border-border/70 shadow-[0_18px_44px_rgba(24,28,46,0.14)]"
        >
          {/* Left tabs */}
          <div className="flex items-end gap-6">
            {LEFT_TABS.map((tab) => (
              <NavTab
                key={tab.href}
                href={tab.href}
                icon={tab.icon}
                label={tab.label}
                isActive={isActive(tab.href)}
              />
            ))}
          </div>

          {/* Center floating cart FAB */}
          <Link
            href="/cart"
            aria-current={pathname === '/cart' ? 'page' : undefined}
            className="absolute left-1/2 -top-6 -translate-x-1/2"
            aria-label={cartCount > 0 ? `Cart · ${cartCount} items` : 'Cart'}
          >
            <motion.div
              whileHover={{ scale: 1.06 }}
              whileTap={{ scale: 0.92 }}
              transition={{ type: 'spring', stiffness: 420, damping: 22 }}
              className="relative flex h-[56px] w-[56px] items-center justify-center rounded-full bg-[#FF7622] text-white shadow-[0_12px_26px_rgba(255,118,34,0.42)] ring-4 ring-background"
            >
              <UiIcon name="bag" className="h-6 w-6" />

              <AnimatePresence>
                {cartCount > 0 && (
                  <motion.div
                    key="badge"
                    initial={{ scale: 0, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 0, opacity: 0 }}
                    transition={{ type: 'spring', stiffness: 600, damping: 28 }}
                    className="absolute -right-1 -top-1 flex min-h-[20px] min-w-[20px] items-center justify-center rounded-full bg-[#181C2E] px-1 text-[10px] font-extrabold text-[#FFD27C] ring-2 ring-background"
                  >
                    {cartCount > 99 ? '99+' : cartCount}
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>

            <p className="mt-1 text-center text-[10px] font-bold uppercase tracking-wider text-[#646982] dark:text-muted-foreground">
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
                label={tab.label}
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
