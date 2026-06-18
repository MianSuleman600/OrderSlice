'use client';

import { Suspense, useState, useMemo, useEffect, useCallback } from 'react';
import { useSearchParams, usePathname, useRouter } from 'next/navigation';
import { Menu, Search, X } from 'lucide-react';
import { useDebouncedCallback } from 'use-debounce';
import SearchBar from '@/src/features/home/components/ui/SearchBar';
import { FilterPanel, type OrderFilters } from '@/src/features/home/components/ui/FilterPanel';
import Notifications from '@/src/features/home/components/ui/Notifications';
import ProfileDropdown from '@/src/features/settings/components/ProfileDropdown';
import ThemeToggle from '@/src/components/ThemeToggle';
import { ConnectionIndicator } from '@/src/hooks/useConnectionStatus';
import { Button } from '@/components/ui/button';
import { motion, AnimatePresence } from 'framer-motion';
import { SuspenseFallback } from '@/components/ui/loading';

function HeaderContent({ onMenuOpen }: { onMenuOpen?: () => void }) {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const { replace } = useRouter();
  const [isMobileSearchOpen, setIsMobileSearchOpen] = useState(false);

  const searchValue = searchParams.get('query') || '';

  const [localSearch, setLocalSearch] = useState(searchValue);

  useEffect(() => {
    setLocalSearch(searchValue);
  }, [searchValue]);

  const debouncedUrlUpdate = useDebouncedCallback((term: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (term) params.set('query', term); else params.delete('query');
    replace(`${pathname}?${params.toString()}`, { scroll: false });
  }, 350);

  const handleSearchChange = useCallback((term: string) => {
    setLocalSearch(term);
    debouncedUrlUpdate(term);
  }, [debouncedUrlUpdate]);

  const currentFilters: OrderFilters = useMemo(() => ({
    search: localSearch,
    statuses: searchParams.get('status')?.split(',').filter(Boolean) || [],
    orderTypes: searchParams.get('type')?.split(',').filter(Boolean) || [],
    paymentTypes: [],
  }), [localSearch, searchParams]);

  const handleFilterChange = (newFilters: OrderFilters) => {
    const params = new URLSearchParams(searchParams.toString());
    if (newFilters.search) params.set('query', newFilters.search); else params.delete('query');
    if (newFilters.statuses.length) params.set('status', newFilters.statuses.join(',')); else params.delete('status');
    if (newFilters.orderTypes.length) params.set('type', newFilters.orderTypes.join(',')); else params.delete('type');
    replace(`${pathname}?${params.toString()}`, { scroll: false });
  };

  const handleEscape = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'Escape') setIsMobileSearchOpen(false);
  }, []);

  return (
    <header className="sticky top-0 z-50 w-full h-14 sm:h-16 border-b border-border/40 bg-background/80 backdrop-blur-xl">
      <div className="flex h-full items-center px-3 sm:px-4 lg:px-6">
        
        {/* MOBILE SEARCH OVERLAY */}
        <AnimatePresence>
          {isMobileSearchOpen && (
            <motion.div 
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="absolute inset-0 z-60 flex items-center bg-background px-4 lg:hidden"
              onKeyDown={handleEscape}
            >
              <SearchBar 
                className="flex-1" 
                value={localSearch}
                onChange={handleSearchChange}
                autoFocus
              />
              <Button 
                variant="ghost" 
                size="icon" 
                onClick={() => setIsMobileSearchOpen(false)} 
                aria-label="Close search"
                className="ml-2 rounded-full hover:bg-muted"
              >
                <X className="h-5 w-5 text-muted-foreground" />
              </Button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* LEFT: Hamburger (mobile) + Search & Filter */}
        <div className="flex flex-1 items-center gap-2 sm:gap-3 lg:gap-4">
          {/* Hamburger — mobile only */}
          {onMenuOpen && (
            <Button
              variant="ghost"
              size="icon"
              aria-label="Open menu"
              className="lg:hidden h-9 w-9 sm:h-10 sm:w-10 shrink-0 rounded-lg sm:rounded-xl hover:bg-muted"
              onClick={onMenuOpen}
            >
              <Menu className="h-5 w-5 text-foreground" />
            </Button>
          )}

          <div className="hidden lg:block w-full max-w-md transition-all duration-300 focus-within:max-w-lg">
            <SearchBar
              value={localSearch}
              onChange={handleSearchChange}
              placeholder="Search orders..."
            />
          </div>

          <Button
            variant="outline"
            size="icon"
            aria-label="Open search"
            className="lg:hidden h-9 w-9 sm:h-10 sm:w-10 shrink-0 rounded-lg sm:rounded-xl border-border/50 bg-card/50 hover:bg-accent"
            onClick={() => setIsMobileSearchOpen(true)}
          >
            <Search className="h-4 w-4 sm:h-4.5 sm:w-4.5 text-muted-foreground" />
          </Button>

          <div className="mx-1 hidden h-5 sm:h-6 w-px bg-border/60 lg:block" />

          <FilterPanel 
            filters={currentFilters} 
            onFiltersChange={handleFilterChange} 
            onClearFilters={() => replace(pathname)} 
          />
        </div>

        {/* RIGHT: Actions */}
        <div className="flex items-center gap-1 sm:gap-2 lg:gap-3 ml-auto">
          <div className="hidden sm:flex">
            <ConnectionIndicator />
          </div>
          <div className="flex items-center gap-1 sm:gap-2 pr-2 sm:pr-3 lg:pr-4 border-r border-border/40 mr-1">
             <ThemeToggle />
             <Notifications />
          </div>
          <ProfileDropdown />
        </div>
      </div>
    </header>
  );
}

export default function DashboardHeader({ onMenuOpen }: { onMenuOpen?: () => void }) {
  return (
    <Suspense
      fallback={
        <SuspenseFallback
          minHeightClassName="h-16"
          className="border-b border-border/40 bg-background/80"
        />
      }
    >
      <HeaderContent onMenuOpen={onMenuOpen} />
    </Suspense>
  );
}

