'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { Search, Command, Loader2, Inbox, Building2, ShoppingCart, Users, LifeBuoy, CreditCard, ClipboardList } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { adminApi } from '@/lib/api';

type SearchResult = {
  id: string;
  label: string;
  sublabel: string;
  href: string;
};

type OrdersResponse = { orders?: { id: string; shopName?: string }[] };
type ShopsResponse = { shops?: { id: string; name: string; owner?: { email?: string } }[] };
type LeadsResponse = { id: string; name: string; shopName?: string }[];
type TicketsResponse = { tickets?: { id: string; subject: string; shopName?: string }[] };
type TransactionsResponse = { id: string; shop?: { profile?: { shopName?: string } }; amount?: string }[];
type AuditLogsResponse = { data?: { id: string; action: string; adminEmail?: string }[] };

type PageSearchConfig = {
  pathPattern: string;
  endpoint: string;
  placeholder: string;
  emptyHint: string;
  icon: React.ReactNode;
  extractResults: (data: unknown) => SearchResult[];
};

const PAGE_CONFIGS: PageSearchConfig[] = [
  {
    pathPattern: '/orders',
    endpoint: '/orders',
    placeholder: 'Search orders...',
    emptyHint: 'Search orders by ID, shop, or customer',
    icon: <ShoppingCart className="h-4 w-4" />,
    extractResults: (data) => ((data as OrdersResponse)?.orders ?? []).map((o) => ({
      id: o.id,
      label: `Order #${o.id.slice(0, 8)}`,
      sublabel: o.shopName ?? '',
      href: `/orders?search=${o.id}`,
    })),
  },
  {
    pathPattern: '/shops',
    endpoint: '/shops',
    placeholder: 'Search shops...',
    emptyHint: 'Search shops by name, owner, or email',
    icon: <Building2 className="h-4 w-4" />,
    extractResults: (data) => ((data as ShopsResponse)?.shops ?? []).map((s) => ({
      id: s.id,
      label: s.name,
      sublabel: s.owner?.email ?? '',
      href: `/shops/${s.id}`,
    })),
  },
  {
    pathPattern: '/leads',
    endpoint: '/leads',
    placeholder: 'Search leads...',
    emptyHint: 'Search leads by name, shop, or email',
    icon: <Users className="h-4 w-4" />,
    extractResults: (data) => ((data as LeadsResponse) ?? []).map((l) => ({
      id: l.id,
      label: l.name,
      sublabel: l.shopName ?? '',
      href: '/leads',
    })),
  },
  {
    pathPattern: '/support',
    endpoint: '/support',
    placeholder: 'Search support tickets...',
    emptyHint: 'Search tickets by subject or shop',
    icon: <LifeBuoy className="h-4 w-4" />,
    extractResults: (data) => ((data as TicketsResponse)?.tickets ?? []).map((t) => ({
      id: t.id,
      label: t.subject,
      sublabel: t.shopName ?? '',
      href: '/support',
    })),
  },
  {
    pathPattern: '/payments',
    endpoint: '/payments/transactions',
    placeholder: 'Search transactions...',
    emptyHint: 'Search transactions by ID or order',
    icon: <CreditCard className="h-4 w-4" />,
    extractResults: (data) => ((data as TransactionsResponse) ?? []).map((t) => ({
      id: t.id,
      label: `${t.id.slice(0, 8)}...`,
      sublabel: `${t.shop?.profile?.shopName ?? ''} - ${t.amount ?? ''}`,
      href: '/payments',
    })),
  },
  {
    pathPattern: '/audit',
    endpoint: '/audit',
    placeholder: 'Search audit logs...',
    emptyHint: 'Search audit logs by action or admin',
    icon: <ClipboardList className="h-4 w-4" />,
    extractResults: (data) => ((data as AuditLogsResponse)?.data ?? []).map((l) => ({
      id: l.id,
      label: l.action,
      sublabel: l.adminEmail ?? '',
      href: '/audit',
    })),
  },
];

function getPageConfig(pathname: string): PageSearchConfig | null {
  for (const config of PAGE_CONFIGS) {
    if (pathname.startsWith(config.pathPattern)) return config;
  }
  return null;
}

export default function GlobalSearch() {
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const pageConfig = getPageConfig(pathname);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setOpen((prev) => {
          const next = !prev;
          if (prev && !next) {
            setTimeout(() => { setQuery(''); setResults([]); }, 0);
          }
          return next;
        });
      }
      if (e.key === 'Escape') {
        setTimeout(() => { setQuery(''); setResults([]); }, 0);
        setOpen(false);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Focus the search input when the modal opens so keyboard users land in it.
  useEffect(() => {
    if (open) {
      // Defer so the input is mounted before focusing.
      const id = setTimeout(() => inputRef.current?.focus(), 0);
      return () => clearTimeout(id);
    }
  }, [open]);

  useEffect(() => {
    if (!pageConfig || !query.trim()) {
      const id = setTimeout(() => setResults([]), 0);
      return () => clearTimeout(id);
    }

    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await adminApi.get(pageConfig.endpoint, { params: { search: query, limit: 5 } });
        const data = res.data.data;
        setResults(pageConfig.extractResults(data));
        setSelectedIndex(0);
      } catch { /* ignore */ }
      setLoading(false);
    }, 300);

    return () => clearTimeout(timer);
  }, [query, pageConfig]);

  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => Math.min(prev + 1, results.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => Math.max(prev - 1, 0));
    } else if (e.key === 'Enter' && results[selectedIndex]) {
      router.push(results[selectedIndex].href);
      setOpen(false);
    }
  }, [results, selectedIndex, router]);

  const placeholder = pageConfig?.placeholder ?? 'Search...';
  const emptyHint = pageConfig?.emptyHint ?? 'Navigate to a page to search its data';

  return (
    <>
      {open && (
        <div
          className="fixed inset-0 bg-black/50 z-50"
          onClick={() => setOpen(false)}
          aria-hidden="true"
        />
      )}

      <Button
        variant="outline"
        size="sm"
        className="relative w-48 justify-start text-muted-foreground gap-2 hidden sm:flex"
        onClick={() => setOpen(true)}
      >
        <Search className="h-4 w-4" />
        <span>{pageConfig ? placeholder : 'Search...'}</span>
        {pageConfig && (
          <kbd className="absolute right-2 pointer-events-none inline-flex h-5 select-none items-center gap-1 rounded border bg-muted px-1.5 font-mono text-[10px] font-medium text-muted-foreground">
            <Command className="h-3 w-3" />K
          </kbd>
        )}
      </Button>

      {open && (
        <div
          ref={panelRef}
          role="dialog"
          aria-modal="true"
          aria-label="Search"
          className="fixed left-1/2 top-1/4 z-50 w-full max-w-lg -translate-x-1/2 rounded-xl border border-border bg-card shadow-2xl"
        >
          <div className="flex items-center border-b px-4">
            {pageConfig?.icon ?? <Search className="h-5 w-5 shrink-0 text-muted-foreground" />}
            <Input
              ref={inputRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={placeholder}
              className="border-0 focus-visible:ring-0 shadow-none"
            />
            <kbd className="text-xs text-muted-foreground">ESC</kbd>
          </div>

          <div className="max-h-80 overflow-y-auto p-2">
            {!pageConfig ? (
              <div className="py-8 text-center">
                <Search className="h-8 w-8 mx-auto text-muted-foreground/40 mb-2" />
                <p className="text-sm text-muted-foreground">Search is not available on this page</p>
              </div>
            ) : loading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
              </div>
            ) : results.length > 0 ? (
              <div className="space-y-1">
                {results.map((result, index) => (
                  <button
                    key={`${result.id}`}
                    className={`w-full flex items-center gap-3 rounded-lg px-3 py-2 text-left text-sm transition-colors ${index === selectedIndex ? 'bg-primary/10 text-primary' : 'hover:bg-muted/50'}`}
                    onClick={() => { router.push(result.href); setOpen(false); }}
                    onMouseEnter={() => setSelectedIndex(index)}
                  >
                    {pageConfig.icon}
                    <div className="min-w-0 flex-1">
                      <p className="font-medium truncate">{result.label}</p>
                      <p className="text-xs text-muted-foreground truncate">{result.sublabel}</p>
                    </div>
                  </button>
                ))}
              </div>
            ) : query.trim() ? (
              <div className="py-8 text-center">
                <Inbox className="h-8 w-8 mx-auto text-muted-foreground/40 mb-2" />
                <p className="text-sm text-muted-foreground">No results found</p>
              </div>
            ) : (
              <div className="py-8 text-center">
                <Search className="h-8 w-8 mx-auto text-muted-foreground/40 mb-2" />
                <p className="text-sm text-muted-foreground">{emptyHint}</p>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}