'use client';

import { AppImage, type ImageData } from '@/src/components/media/AppImage';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  ArrowLeft, Bell, ChevronDown, ClipboardList, Heart, Home,
  LogIn, LogOut, Menu, Minus, Moon, Plus, Search, Share, ShoppingBag,
  ShoppingCart, Sun, Trash2, User, X,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import { useTheme } from 'next-themes';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { useCustomer } from '@/features/auth/hooks/useCustomer';
import { useCart } from '@/src/providers/CartContext';
import { useAuthModal } from '@/src/providers/AuthModalProvider';
import { NotificationBadge } from '@/src/components/NotificationBadge';
import { shopApi } from '@/features/shops/api/shopApi';
import { cn } from '@/lib/utils';
import { getNavLinks } from '@/src/config/navigation';
import toast from 'react-hot-toast';
import dynamic from 'next/dynamic';

const Logo = dynamic(() => import('@/src/components/Logo'), {
  ssr: false,
  loading: () => <span style={{ width: 120, height: 36, display: 'inline-block' }} />,
});

// ─── Constants ────────────────────────────────────────────────────────────────

const DESKTOP_NAV = getNavLinks(['discover', 'orders', 'saved']);

const HIDDEN_PATHS = ['/login', '/register', '/verify', '/splash'];

// ─── Search Bar ───────────────────────────────────────────────────────────────

function SearchBar({ mobile = false, onClose }: { mobile?: boolean; onClose?: () => void }) {
  const router = useRouter();
  const pathname = usePathname();
  const [q, setQ] = useState('');
  const initialized = useRef(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!initialized.current) {
      initialized.current = true;
      const params = new URLSearchParams(window.location.search);
      const urlQ = params.get('q') ?? '';
      if (urlQ) setQ(urlQ);
    }
  }, []);

  useEffect(() => {
    if (mobile) inputRef.current?.focus();
  }, [mobile]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = q.trim();
    if (!trimmed) return;
    router.push(`/?q=${encodeURIComponent(trimmed)}`);
    onClose?.();
  }

  function handleChange(value: string) {
    setQ(value);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      if (pathname === '/') {
        const params = new URLSearchParams(window.location.search);
        if (value.trim()) {
          params.set('q', value.trim());
        } else {
          params.delete('q');
        }
        const qs = params.toString();
        const url = qs ? `/?${qs}` : '/';
        window.history.replaceState(null, '', url);
      }
    }, 400);
  }

  if (mobile) {
    return (
      <div className="fixed inset-0 z-[60] flex flex-col bg-background lg:hidden">
        <div className="flex h-14 items-center gap-2 border-b border-border/40 bg-background/95 backdrop-blur-lg px-4">
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
            aria-label="Close search"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <form onSubmit={handleSubmit} className="flex flex-1 items-center gap-2">
            <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
            <input
              ref={inputRef}
              type="text"
              value={q}
              onChange={(e) => handleChange(e.target.value)}
              placeholder="Search restaurants or dishes..."
              className="flex-1 bg-transparent text-[15px] text-foreground outline-none placeholder:text-muted-foreground/60"
            />
            {q && (
              <button type="button" onClick={() => { setQ(''); inputRef.current?.focus(); }} aria-label="Clear search">
                <X className="h-4 w-4 text-muted-foreground" />
              </button>
            )}
          </form>
        </div>
        <div className="flex-1 overflow-y-auto px-4 py-6">
          <p className="text-[13px] font-medium text-muted-foreground">
            {q.trim() ? `Searching for "${q}"...` : 'Type to search restaurants and dishes'}
          </p>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="group flex w-full max-w-[320px] items-center gap-2 rounded-full border border-border/50 bg-muted/40 px-3.5 py-2 transition hover:border-primary/30 hover:bg-muted focus-within:border-primary/40 focus-within:bg-card focus-within:ring-2 focus-within:ring-primary/10"
    >
      <Search className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
      <input
        type="text"
        value={q}
        onChange={(e) => handleChange(e.target.value)}
        placeholder="Search shops or dishes..."
        className="flex-1 bg-transparent text-[13px] text-foreground outline-none placeholder:text-muted-foreground/60"
      />
      {q && (
        <button type="button" onClick={() => setQ('')} aria-label="Clear search">
          <X className="h-3.5 w-3.5 text-muted-foreground hover:text-foreground" />
        </button>
      )}
    </form>
  );
}

// ─── Cart Dropdown ────────────────────────────────────────────────────────────

function CartDropdown({ onClose }: { onClose: () => void }) {
  const { cart, cartCount, cartTotal, updateItemQty, removeItem } = useCart();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handler(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    }
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [onClose]);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: 8, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 8, scale: 0.97 }}
      transition={{ duration: 0.18, ease: 'easeOut' }}
      className="absolute right-0 top-full mt-2 w-[340px] origin-top-right overflow-hidden rounded-2xl border border-border/60 bg-card shadow-xl shadow-black/10 ring-1 ring-black/5"
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-border/40 px-4 py-3">
        <div>
          <p className="text-[13px] font-bold text-foreground">Your Cart</p>
          {cart?.shop?.profile?.shopName && (
            <p className="text-[11px] text-muted-foreground">{cart.shop.profile.shopName}</p>
          )}
        </div>
        <button onClick={onClose} className="rounded-full p-1 text-muted-foreground hover:bg-muted hover:text-foreground" aria-label="Close cart dropdown">
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Items */}
      {!cart || cartCount === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 py-10 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-muted">
            <ShoppingBag className="h-7 w-7 text-muted-foreground/50" />
          </div>
          <div>
            <p className="text-[13px] font-semibold text-foreground">Cart is empty</p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">Add items to get started</p>
          </div>
        </div>
      ) : (
        <>
          <div className="max-h-[260px] overflow-y-auto px-3 py-2 scrollbar-thin">
            {cart.items.map((item) => (
              <div key={item.id} className="flex items-center gap-3 rounded-xl px-1 py-2 hover:bg-muted/40">
                <div className="flex-1 min-w-0">
                  <p className="truncate text-[13px] font-semibold text-foreground">{item.name}</p>
                  {item.sizeName && (
                    <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">{item.sizeName}</p>
                  )}
                  <p className="text-[12px] font-bold text-primary">Rs. {(Number(item.unitPrice) * item.quantity).toLocaleString()}</p>
                </div>
                {/* Qty controls */}
                <div className="flex items-center gap-1 rounded-full border border-border/50 bg-muted/50 p-0.5">
                  <button
                    onClick={() => removeItem(item.id)}
                    className="flex h-6 w-6 items-center justify-center rounded-full text-muted-foreground transition hover:bg-card hover:text-red-500"
                  >
                    {item.quantity === 1 ? <Trash2 className="h-3 w-3" /> : <Minus className="h-3 w-3" />}
                  </button>
                  <span className="w-5 text-center text-[12px] font-bold text-foreground">{item.quantity}</span>
                  <button
                    onClick={() => updateItemQty(item.id, item.quantity + 1)}
                    disabled={item.quantity >= 20}
                    className="flex h-6 w-6 items-center justify-center rounded-full text-muted-foreground transition hover:bg-card hover:text-foreground disabled:opacity-30"
                  >
                    <Plus className="h-3 w-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Footer */}
          <div className="border-t border-border/40 px-4 py-3">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-[13px] text-muted-foreground">Subtotal ({cartCount} items)</span>
              <span className="text-[15px] font-black text-foreground">Rs. {cartTotal.toLocaleString()}</span>
            </div>
            <Link
              href="/cart"
              onClick={onClose}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-primary py-2.5 text-[13px] font-bold text-white transition hover:bg-primary/90"
            >
              Go to Cart
              <ShoppingCart className="h-4 w-4" />
            </Link>
          </div>
        </>
      )}
    </motion.div>
  );
}

// ─── User Dropdown ────────────────────────────────────────────────────────────

function UserMenu({ user, onLogout, isLoggingOut, onClose }: {
  user: { fullName?: string | null; email?: string | null; avatarUrl?: string | null; avatar?: ImageData } | null;
  onLogout: () => void;
  isLoggingOut: boolean;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handler(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    }
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [onClose]);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: 8, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 8, scale: 0.97 }}
      transition={{ duration: 0.18, ease: 'easeOut' }}
      className="absolute right-0 top-full mt-2 w-[220px] origin-top-right overflow-hidden rounded-2xl border border-border/60 bg-card shadow-xl shadow-black/10 ring-1 ring-black/5"
    >
      {/* User Info */}
      <div className="border-b border-border/40 px-4 py-3">
        <div className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full bg-primary/15 text-[14px] font-black text-primary">
          {(user?.avatar?.src || user?.avatarUrl) ? (
            <AppImage image={user.avatar ?? user.avatarUrl} alt="" sizes="36px" aspectRatio="1/1" fallback="avatar" />
          ) : (
            user?.fullName?.charAt(0)?.toUpperCase() ?? '?'
          )}
        </div>
        <p className="mt-2 text-[13px] font-bold text-foreground">{user?.fullName ?? 'Customer'}</p>
        <p className="text-[11px] text-muted-foreground truncate">{user?.email ?? ''}</p>
      </div>

      {/* Links */}
      <div className="py-1.5">
        {[
          { href: '/profile', icon: User, label: 'My Profile' },
          { href: '/orders', icon: ClipboardList, label: 'My Orders' },
          { href: '/stash', icon: Heart, label: 'Saved Items' },
        ].map(({ href, icon: Icon, label }) => (
          <Link
            key={href}
            href={href}
            onClick={onClose}
            className="flex items-center gap-3 px-4 py-2.5 text-[13px] font-medium text-foreground transition hover:bg-muted"
          >
            <Icon className="h-4 w-4 text-muted-foreground" />
            {label}
          </Link>
        ))}
      </div>

      {/* Logout */}
      <div className="border-t border-border/40 p-1.5">
        <button
          onClick={() => { onLogout(); onClose(); }}
          disabled={isLoggingOut}
          className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-medium text-destructive transition hover:bg-destructive/10 disabled:opacity-50"
        >
          <LogOut className="h-4 w-4" />
          {isLoggingOut ? 'Signing out…' : 'Sign out'}
        </button>
      </div>
    </motion.div>
  );
}

// ─── Main Navbar ──────────────────────────────────────────────────────────────

export default function CustomerNavbar({ showShopSearch = true }: { showShopSearch?: boolean }) {
  const pathname = usePathname();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user, isAuthenticated } = useCustomer();
  const { showAuthModal } = useAuthModal();
  const { logout, isLoggingOut } = useAuth();
  const { cartCount } = useCart();
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);

  const [cartOpen, setCartOpen] = useState(false);
  const [userOpen, setUserOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [shopSearchQuery, setShopSearchQuery] = useState('');
  const shopSearchDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleBack = () => {
    const parts = pathname.split('/');
    if (parts.length >= 5 && parts[3] === 'item') {
      router.push(`/shop/${parts[2]}`);
    } else {
      router.push('/');
    }
  };

  // Close dropdowns on route change
  useEffect(() => {
    setCartOpen(false);
    setUserOpen(false);
    setMobileSearchOpen(false);
  }, [pathname]);

  const isShopRoute = pathname.startsWith('/shop/');
  const isCartPage = pathname === '/cart';
  const isDecisionMode = isShopRoute || isCartPage;

  // Resolve slug → UUID for save/unsave/check
  const shopSlug = isShopRoute ? pathname.split('/')[2] : null;

  const shopDetailQuery = useQuery({
    queryKey: ['customer-shop-detail', shopSlug],
    queryFn: () => shopSlug ? shopApi.getShopBySlug(shopSlug) : Promise.reject(),
    enabled: !!shopSlug,
    staleTime: 1000 * 60 * 5,
  });

  const actualShopId = shopDetailQuery.data?.id ?? null;
  const shopName = shopDetailQuery.data?.shopName ?? null;

  // Check if shop is saved (uses UUID)
  const { data: isSaved = false } = useQuery({
    queryKey: ['shop-saved', actualShopId],
    queryFn: () => actualShopId ? shopApi.checkShopSaved(actualShopId) : Promise.resolve(false),
    enabled: !!actualShopId && isAuthenticated,
  });

  // Save/unsave mutation (optimistic, uses UUID)
  const saveMutation = useMutation({
    mutationFn: () => actualShopId ? shopApi.saveShop(actualShopId) : Promise.reject(),
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: ['shop-saved', actualShopId] });
      queryClient.setQueryData(['shop-saved', actualShopId], true);
    },
    onError: (error) => {
      queryClient.setQueryData(['shop-saved', actualShopId], false);
      toast.error(error instanceof Error ? error.message : 'Failed to save shop');
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['shop-saved', actualShopId] });
      queryClient.invalidateQueries({ queryKey: ['saved-shops'] });
    },
  });

  const unsaveMutation = useMutation({
    mutationFn: () => actualShopId ? shopApi.unsaveShop(actualShopId) : Promise.reject(),
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: ['shop-saved', actualShopId] });
      queryClient.setQueryData(['shop-saved', actualShopId], false);
    },
    onError: (error) => {
      queryClient.setQueryData(['shop-saved', actualShopId], true);
      toast.error(error instanceof Error ? error.message : 'Failed to remove shop');
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['shop-saved', actualShopId] });
      queryClient.invalidateQueries({ queryKey: ['saved-shops'] });
    },
  });

  const handleToggleSave = useCallback(() => {
    if (!isAuthenticated) {
      showAuthModal('login');
      return;
    }
    if (isSaved) {
      unsaveMutation.mutate();
    } else {
      saveMutation.mutate();
    }
  }, [isAuthenticated, isSaved, saveMutation, unsaveMutation, showAuthModal]);

  const handleShare = async () => {
    if (typeof window === 'undefined') return;
    const url = window.location.href;
    const title = shopName ? `Order from ${shopName} on OrderSlice!` : 'OrderSlice';
    
    if (navigator.share) {
      try {
        await navigator.share({
          title,
          url,
        });
      } catch (err) {
        console.error('Error sharing:', err);
      }
    } else {
      try {
        await navigator.clipboard.writeText(url);
        toast.success('Link copied to clipboard!');
      } catch (err) {
        console.error('Failed to copy!', err);
      }
    }
  };

  if (HIDDEN_PATHS.some((p) => pathname.startsWith(p))) return null;

  const activeSection =
    pathname === '/' ? 'Discover' :
      pathname.startsWith('/orders') ? 'My Orders' :
        pathname.startsWith('/stash') ? 'Saved' :
          pathname.startsWith('/profile') ? 'Profile' : '';

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-border/40 bg-background/92 backdrop-blur-lg">
        <div className="mx-auto flex h-14 max-w-7xl items-center gap-3 px-4 md:px-6">

          {/* Left: logo or shop name */}
          <div className="flex shrink-0 items-center gap-2 md:gap-3">
            {isShopRoute && (
              <button
                type="button"
                onClick={handleBack}
                className="flex h-11 w-11 items-center justify-center rounded-full text-muted-foreground transition hover:bg-muted hover:text-foreground md:hidden"
                aria-label="Back"
              >
                <ArrowLeft className="h-5 w-5" />
              </button>
            )}
            {!isShopRoute ? (
              <Logo href="/" width={120} />
            ) : (
              shopName && (
                <span className="text-[17px] font-black tracking-tight text-foreground truncate max-w-[140px] md:max-w-xs">
                  {shopName}
                </span>
              )
            )}
          </div>

          {!isDecisionMode ? (
            <>
              {/* Desktop nav links */}
              <nav className="ml-5 hidden items-center gap-1 lg:flex">
                {DESKTOP_NAV.map(({ href, label }) => {
                  const active = activeSection === label;
                  return (
                    <Link
                      key={href}
                      href={href}
                      className={cn(
                        'rounded-full px-3.5 py-1.5 text-[13px] font-semibold transition-colors',
                        active
                          ? 'bg-primary/10 text-primary'
                          : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                      )}
                    >
                      {label}
                    </Link>
                  );
                })}
              </nav>

              {/* Desktop search */}
              <div className="ml-auto hidden flex-1 items-center justify-center lg:flex">
                <SearchBar />
              </div>
            </>
          ) : showShopSearch && (
            <>
              {/* Desktop search (shop menu scope) */}
              <div className="ml-auto hidden flex-1 items-center justify-center lg:flex">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    window.dispatchEvent(new CustomEvent('shop-menu-search', { detail: shopSearchQuery }));
                  }}
                  className="group flex w-full max-w-[380px] items-center gap-2 rounded-full border border-border/50 bg-muted/30 px-3.5 py-2 transition hover:border-primary/30 hover:bg-muted focus-within:border-primary/40 focus-within:bg-card focus-within:ring-2 focus-within:ring-primary/10 shadow-sm"
                >
                  <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
                  <input
                    type="text"
                    value={shopSearchQuery}
                    onChange={(e) => {
                      setShopSearchQuery(e.target.value);
                      if (shopSearchDebounceRef.current) clearTimeout(shopSearchDebounceRef.current);
                      shopSearchDebounceRef.current = setTimeout(() => {
                        window.dispatchEvent(new CustomEvent('shop-menu-search', { detail: e.target.value }));
                      }, 300);
                    }}
                    placeholder={`Search in ${shopName || 'menu'}...`}
                    className="flex-1 bg-transparent text-[13px] font-medium text-foreground outline-none placeholder:text-muted-foreground/60"
                  />
                  {shopSearchQuery && (
                    <button
                      type="button"
                      onClick={() => {
                        setShopSearchQuery('');
                        window.dispatchEvent(new CustomEvent('shop-menu-search', { detail: '' }));
                      }}
                      aria-label="Clear search"
                    >
                      <X className="h-3.5 w-3.5 text-muted-foreground hover:text-foreground" />
                    </button>
                  )}
                </form>
              </div>
            </>
          )}

          {/* Right actions */}
          <div className={cn('ml-auto flex items-center gap-1', (showShopSearch || !isDecisionMode) && 'lg:ml-3')}>

            {isShopRoute && (
              <div className="flex items-center gap-1 mr-1 lg:border-r lg:border-border/50 lg:pr-3 lg:mr-2">
                <button
                  type="button"
                  onClick={handleToggleSave}
                  disabled={saveMutation.isPending || unsaveMutation.isPending}
                  className={cn(
                    "flex h-11 w-11 items-center justify-center rounded-full transition lg:h-8 lg:w-auto lg:px-3 disabled:opacity-50",
                    isSaved 
                      ? "bg-red-500/10 text-red-500 hover:bg-red-500/20" 
                      : "text-muted-foreground hover:bg-muted hover:text-red-500"
                  )}
                  aria-label={isSaved ? "Remove from Saved" : "Save Shop"}
                >
                  <Heart className={cn("h-4 w-4", isSaved && "fill-current")} />
                  <span className="hidden text-[12px] font-semibold lg:block">
                    {saveMutation.isPending || unsaveMutation.isPending 
                      ? "..." 
                      : isSaved ? "Saved" : "Save"}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={handleShare}
                  className="flex h-11 w-11 items-center justify-center rounded-full text-muted-foreground transition hover:bg-muted hover:text-foreground lg:h-8 lg:w-auto lg:px-3"
                  aria-label="Share Shop"
                >
                  <Share className="h-4 w-4" />
                  <span className="hidden text-[12px] font-semibold lg:block">Share</span>
                </button>
              </div>
            )}

            {/* Mobile search — icon only */}
            {!isDecisionMode ? (
              <button
                type="button"
                onClick={() => setMobileSearchOpen(true)}
                className="flex h-11 w-11 items-center justify-center rounded-full text-muted-foreground transition hover:bg-muted hover:text-foreground lg:hidden"
                aria-label="Search"
              >
                <Search className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  window.dispatchEvent(new CustomEvent('shop-menu-search', { detail: shopSearchQuery }));
                }}
                className="flex h-11 w-11 items-center justify-center rounded-full text-muted-foreground transition hover:bg-muted hover:text-foreground lg:hidden"
                aria-label="Search Menu"
              >
                <Search className="h-4 w-4" />
              </button>
            )}

            {/* Bell — authenticated only */}
            {isAuthenticated && (
              <NotificationBadge />
            )}

            {/* Dark/Light mode toggle */}
            {mounted && (
              <button
                type="button"
                onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}
                className="flex h-11 w-11 items-center justify-center rounded-full text-muted-foreground transition hover:bg-muted hover:text-foreground lg:h-8 lg:w-8"
                aria-label={resolvedTheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              >
                {resolvedTheme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </button>
            )}

            {/* Cart button + dropdown */}
            <div className="relative hidden lg:block">
              <button
                type="button"
                onClick={() => { setCartOpen((o) => !o); setUserOpen(false); }}
                className={cn(
                  'relative flex h-8 w-8 items-center justify-center rounded-full transition',
                  cartOpen ? 'bg-primary/10 text-primary' : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                )}
                aria-label={`Cart${cartCount > 0 ? ` · ${cartCount} items` : ''}`}
              >
                <ShoppingCart className="h-4 w-4" />
                <AnimatePresence>
                  {cartCount > 0 && (
                    <motion.span
                      key="badge"
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      exit={{ scale: 0 }}
                      className="absolute -right-0.5 -top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-primary text-[9px] font-black text-white"
                    >
                      {cartCount > 9 ? '9+' : cartCount}
                    </motion.span>
                  )}
                </AnimatePresence>
              </button>

              <AnimatePresence>
                {cartOpen && <CartDropdown key="cart-dd" onClose={() => setCartOpen(false)} />}
              </AnimatePresence>
            </div>

            {/* Auth */}
            {isAuthenticated ? (
              <div className="relative ml-1 hidden lg:block">
                <button
                  type="button"
                  onClick={() => { setUserOpen((o) => !o); setCartOpen(false); }}
                  className={cn(
                    'flex h-8 items-center gap-1.5 rounded-full px-2 transition',
                    userOpen ? 'bg-primary/10' : 'hover:bg-muted',
                  )}
                >
                  <div className="flex h-6 w-6 items-center justify-center overflow-hidden rounded-full bg-primary/15 text-[10px] font-black text-primary">
                    {(user?.avatar?.src || user?.avatarUrl) ? (
                      <AppImage image={user.avatar ?? user.avatarUrl} alt="" sizes="24px" aspectRatio="1/1" fallback="avatar" />
                    ) : (
                      user?.fullName?.charAt(0)?.toUpperCase() ?? <User className="h-3.5 w-3.5" />
                    )}
                  </div>
                  <span className="hidden text-[12px] font-semibold text-foreground md:block">
                    {user?.fullName?.split(' ')[0] ?? 'Me'}
                  </span>
                  <ChevronDown className={cn('hidden h-3 w-3 text-muted-foreground transition-transform md:block', userOpen && 'rotate-180')} />
                </button>

                <AnimatePresence>
                  {userOpen && (
                    <UserMenu
                      key="user-dd"
                      user={user}
                      onLogout={() => logout('global')}
                      isLoggingOut={isLoggingOut}
                      onClose={() => setUserOpen(false)}
                    />
                  )}
                </AnimatePresence>
              </div>
            ) : (
              <div className="ml-1 hidden items-center gap-1 lg:flex">
                <button
                  type="button"
                  onClick={() => showAuthModal('login')}
                  className="hidden h-8 items-center gap-1.5 rounded-full px-3 text-[12px] font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground md:flex"
                >
                  <LogIn className="h-4 w-4" />
                  Login
                </button>
                <button
                  type="button"
                  onClick={() => showAuthModal('register')}
                  className="flex h-8 items-center rounded-full bg-primary px-3.5 text-[12px] font-semibold text-white transition hover:bg-primary/90"
                >
                  Sign up
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Mobile search overlay */}
      <AnimatePresence>
        {mobileSearchOpen && (
          <motion.div
            key="mobile-search"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
          >
            <SearchBar mobile onClose={() => setMobileSearchOpen(false)} />
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
