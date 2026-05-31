'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ChevronDownIcon,
  UserIcon,
  ArrowRightOnRectangleIcon,
} from '@heroicons/react/24/outline';
import { useShop } from '@/src/features/auth/hooks/useShop';
import { useAuth } from '@/src/features/auth/hooks/useAuth';
import { useShopProfile } from '@/src/features/shop/hooks/useShopProfile';
import { useIsMounted } from '@/src/hooks/useIsMounted';

export default function ProfileDropdown({ className = '' }: { className?: string }) {
  const isMounted = useIsMounted();
  const { user, shop, isLoading } = useShop();
  const { logout, isLoggingOut } = useAuth();
  const { profile } = useShopProfile(shop?.id);

  const [isOpen, setIsOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  if (!isMounted || isLoading) {
    return (
      <div className={`flex items-center gap-2.5 px-2 ${className}`}>
        <div className="h-9 w-9 rounded-full bg-muted animate-pulse" />
        <div className="hidden h-4 w-20 rounded bg-muted animate-pulse sm:block" />
      </div>
    );
  }

  if (!user) return null;

  const shopName = profile?.shopName || shop?.name;
  const displayName = shopName || 'Shop Owner';
  const displayEmail = user.email || '';
  const avatarUrl =
    profile?.logoUrl ||
    `https://ui-avatars.com/api/?name=${encodeURIComponent(displayName)}`;

  return (
    <div className={`relative ${className}`} ref={ref}>
      <button
        type="button"
        className="group flex cursor-pointer items-center gap-2 rounded-lg px-1.5 py-1.5 transition-all duration-200 hover:bg-accent/60 focus:outline-none"
        onClick={() => setIsOpen(!isOpen)}
        aria-expanded={isOpen}
      >
        <div className="relative h-8 w-8 sm:h-9 sm:w-9 overflow-hidden rounded-full border border-border shadow-sm transition-transform group-hover:scale-105">
          <Image
            src={avatarUrl}
            alt="profile"
            fill
            className="object-cover"
            sizes="32px"
            priority
          />
        </div>

        <div className="hidden min-w-0 text-left sm:block">
          <span className="block truncate text-sm font-bold text-foreground">
            {displayName}
          </span>
        </div>

        <ChevronDownIcon
          className={`h-3.5 w-3.5 sm:h-4 sm:w-4 text-muted-foreground transition-transform duration-200 ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.95 }}
            transition={{ duration: 0.1, ease: 'easeOut' }}
            className="absolute right-0 z-50 mt-2 w-52 sm:w-56 origin-top-right rounded-xl border border-border bg-popover p-1.5 shadow-xl"
          >
            <div className="mb-1 border-b border-border/40 px-3 py-2">
              <p className="truncate text-sm font-bold text-foreground">{displayName}</p>
              <p className="truncate text-[10px] sm:text-[11px] text-muted-foreground">{displayEmail}</p>
            </div>

            <div className="space-y-0.5">
              <Link
                href="/dashboard/profile"
                className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-foreground transition-colors hover:bg-accent"
                onClick={() => setIsOpen(false)}
              >
                <UserIcon className="h-4 w-4 text-muted-foreground" />
                Shop Profile
              </Link>

              <hr className="my-1 border-border/30" />

              <button
                onClick={() => logout('local')}
                disabled={isLoggingOut}
                className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-destructive transition-colors hover:bg-destructive/10 disabled:opacity-60"
              >
                <ArrowRightOnRectangleIcon className="h-4 w-4" />
                {isLoggingOut ? 'Logging out...' : 'Log out'}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}