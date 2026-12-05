'use client';

import { AppImage } from '@/src/components/media/AppImage';

import { useState, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Loader2, Send, Bell, CheckCircle2, AlertCircle, Package, Tag, ImageIcon, Search } from 'lucide-react';
import { notificationsService } from '../services/notificationsService';
import { useShop } from '@/src/features/auth/hooks/useShop';
import { PlanFeatureGate } from '@/components/PlanFeatureGate';
import { useShopProfile } from '@/src/features/shop/hooks/useShopProfile';
import { useMenuItems } from '@/src/features/menu/hooks/useMenuItems';
import { useCategories } from '@/src/features/menu/hooks/useCategories';
import { useDeals } from '@/src/features/deals/hooks/useDeals';
import { useBanners } from '@/src/features/banners/hooks/useBanners';
import type { MenuItem } from '@/src/features/menu/types';
import type { Deal } from '@/src/features/deals/types';
import type { Banner } from '@/src/features/banners/types';
import type { Category } from '@/src/features/menu/types';
import { cn } from '@/lib/utils';
import toast from 'react-hot-toast';

type TabType = 'menu' | 'deals' | 'banners';

interface SelectedItem {
  type: TabType;
  id: string;
  title: string;
  message: string;
  imageUrl: string | null;
  imageAssetId?: string | null;
  deepLink: string;
}

function getDefaultMessage(item: { name?: string; title?: string; description?: string | null }): string {
  return item.description || `Check out our ${item.name || item.title || 'latest offer'}!`;
}

export default function SendNotificationPage() {
  const { shop } = useShop();
  const { profile } = useShopProfile(shop?.id);
  const slug = profile?.slug;

  const { categories } = useCategories();
  const { items: menuItems } = useMenuItems();
  const { data: dealsData } = useDeals();
  const { banners } = useBanners();
  const deals = dealsData;

  const [activeTab, setActiveTab] = useState<TabType>('menu');
  const [selected, setSelected] = useState<SelectedItem | null>(null);
  const [customMessage, setCustomMessage] = useState('');
  const [isPending, setIsPending] = useState(false);
  const [result, setResult] = useState<{ sent: number; totalCustomers: number; failed: number } | null>(null);

  const itemsByCategory = useMemo(() => {
    if (!menuItems || !categories) return [];
    const cats = (categories as Category[]).filter(c => c.isActive).sort((a, b) => a.sortOrder - b.sortOrder);
    const items = (menuItems as MenuItem[]).filter(i => i.isActive);
    return cats.map(cat => ({
      category: cat,
      items: items.filter(i => i.categoryId === cat.id),
    })).filter(section => section.items.length > 0);
  }, [menuItems, categories]);

  const activeDeals = useMemo(() => {
    if (!deals) return [];
    return (deals as Deal[]).filter(d => d.isActive);
  }, [deals]);

  const activeBanners = useMemo(() => {
    if (!banners) return [];
    return (banners as Banner[]).filter(b => b.isActive).sort((a, b) => b.priority - a.priority);
  }, [banners]);

  const activeItems = useMemo(() => {
    if (!menuItems) return [];
    return (menuItems as MenuItem[]).filter(i => i.isActive);
  }, [menuItems]);

  const handleSelect = (item: SelectedItem) => {
    setSelected(item);
    setCustomMessage(item.message);
    setResult(null);
  };

  const handleSend = async () => {
    if (!selected || !shop?.id) return;

    setIsPending(true);
    setResult(null);

    try {
      const res = await notificationsService.sendToCustomers({
        title: selected.title,
        message: customMessage.trim() || selected.message,
        imageAssetId: selected.imageAssetId ?? undefined,
        deepLink: selected.deepLink || undefined,
      });
      setResult(res);
      toast.success(`Notification sent to ${res.sent} customers`);
      setSelected(null);
      setCustomMessage('');
    } catch {
      toast.error('Failed to send notification');
    } finally {
      setIsPending(false);
    }
  };

  const tabs: { key: TabType; label: string; icon: React.ElementType; count: number }[] = [
    { key: 'menu', label: 'Menu Items', icon: Package, count: activeItems.length },
    { key: 'deals', label: 'Deals', icon: Tag, count: activeDeals.length },
    { key: 'banners', label: 'Banners', icon: ImageIcon, count: activeBanners.length },
  ];

  return (
    <PlanFeatureGate feature="pushNotifications" fallback={
      <div className="mx-auto max-w-lg py-20 text-center">
        <Bell className="mx-auto h-12 w-12 text-muted-foreground/40" />
        <h2 className="mt-4 text-xl font-bold">Not Available</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Push notifications are not available on your current plan. Upgrade to enable this feature.
        </p>
      </div>
    }>
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Send Notification</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Choose a menu item, deal, or banner to notify your customers. Only customers who saved your shop will receive it.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 rounded-xl bg-muted/50 p-1" role="tablist">
        {tabs.map(tab => (
          <button
            key={tab.key}
            role="tab"
            aria-selected={activeTab === tab.key}
            onClick={() => { setActiveTab(tab.key); setSelected(null); setCustomMessage(''); setResult(null); }}
            className={cn(
              'flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-all',
              activeTab === tab.key
                ? 'bg-card text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            <tab.icon className="h-4 w-4" />
            {tab.label}
            <span className="ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-muted px-1.5 text-[10px] font-bold">
              {tab.count}
            </span>
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-5 gap-6">
        {/* Item selector */}
        <div className={cn('xl:col-span-3 space-y-1', selected ? 'hidden xl:block' : '')}>
          {activeTab === 'menu' && (
            itemsByCategory.length === 0 ? (
              <Card>
                <CardContent className="flex flex-col items-center justify-center py-12">
                  <Package className="h-12 w-12 text-muted-foreground/30 mb-3" />
                  <p className="text-sm font-medium text-muted-foreground">No menu items yet</p>
                  <p className="text-xs text-muted-foreground/60 mt-1">Add items to your menu first</p>
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-4">
                {itemsByCategory.map(section => (
                  <div key={section.category.id}>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-2 px-1">
                      {section.category.name}
                      <span className="ml-2 font-normal text-muted-foreground/50">{section.items.length}</span>
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {section.items.map(item => (
                        <ItemCard
                          key={item.id}
                          title={item.name}
                          subtitle={`Rs. ${(item as MenuItem).sellingPrice?.toLocaleString() ?? ''}`}
                          imageUrl={item.imageUrl}
                          isSelected={selected?.id === item.id}
                          onClick={() => handleSelect({
                            type: 'menu',
                            id: item.id,
                            title: item.name,
                            message: getDefaultMessage(item),
                            imageUrl: item.imageUrl,
                            imageAssetId: item.imageAssetId,
                            deepLink: slug ? `/shop/${slug}?item=${item.id}` : `/shop/${shop?.id}?item=${item.id}`,
                          })}
                        />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )
          )}

          {activeTab === 'deals' && (
            activeDeals.length === 0 ? (
              <Card>
                <CardContent className="flex flex-col items-center justify-center py-12">
                  <Tag className="h-12 w-12 text-muted-foreground/30 mb-3" />
                  <p className="text-sm font-medium text-muted-foreground">No active deals</p>
                  <p className="text-xs text-muted-foreground/60 mt-1">Create a deal first</p>
                </CardContent>
              </Card>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {(activeDeals as Deal[]).map(deal => (
                  <ItemCard
                    key={deal.id}
                    title={deal.title}
                    subtitle={`Rs. ${deal.dealPrice?.toLocaleString() ?? ''} Deal`}
                    imageUrl={deal.imageUrl}
                    isSelected={selected?.id === deal.id}
                    onClick={() => handleSelect({
                      type: 'deals',
                      id: deal.id,
                      title: deal.title,
                      message: getDefaultMessage(deal),
                      imageUrl: deal.imageUrl,
                      imageAssetId: deal.imageAssetId,
                      deepLink: slug ? `/shop/${slug}?deal=${deal.id}` : `/shop/${shop?.id}?deal=${deal.id}`,
                    })}
                  />
                ))}
              </div>
            )
          )}

          {activeTab === 'banners' && (
            activeBanners.length === 0 ? (
              <Card>
                <CardContent className="flex flex-col items-center justify-center py-12">
                  <ImageIcon className="h-12 w-12 text-muted-foreground/30 mb-3" />
                  <p className="text-sm font-medium text-muted-foreground">No active banners</p>
                  <p className="text-xs text-muted-foreground/60 mt-1">Create a promotional banner first</p>
                </CardContent>
              </Card>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {(activeBanners as Banner[]).map(banner => (
                  <ItemCard
                    key={banner.id}
                    title={banner.title}
                    subtitle={banner.subtitle ?? ''}
                    imageUrl={banner.imageUrl}
                    isSelected={selected?.id === banner.id}
                    onClick={() => handleSelect({
                      type: 'banners',
                      id: banner.id,
                      title: banner.title,
                      message: banner.subtitle || `Check out our latest promotion!`,
                      imageUrl: banner.imageUrl,
                      imageAssetId: banner.imageAssetId,
                      deepLink: slug ? `/shop/${slug}` : `/shop/${shop?.id}`,
                    })}
                  />
                ))}
              </div>
            )
          )}
        </div>

        {/* Preview & Send panel */}
        <div className={cn('xl:col-span-2', !selected ? 'hidden xl:block' : '')}>
          {selected ? (
            <div className="space-y-4 xl:sticky xl:top-4">
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Bell className="h-4 w-4" />
                    Notification Preview
                  </CardTitle>
                  <CardDescription>
                    This is how the notification will look on your customers&apos; devices.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-start gap-3 rounded-xl border bg-muted/20 p-3">
                    {selected.imageUrl ? (
                      <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-lg">
                        <AppImage image={selected.imageUrl} alt="" sizes="64px" fill />
                      </div>
                    ) : (
                      <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg bg-muted">
                        <Package className="h-6 w-6 text-muted-foreground/40" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold">{selected.title}</p>
                      <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">
                        {customMessage || selected.message}
                      </p>
                      {selected.deepLink && (
                        <p className="text-[10px] text-muted-foreground/50 mt-1 font-mono truncate">
                          → {selected.deepLink}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="message">Message *</Label>
                    <Textarea
                      id="message"
                      placeholder="Enter your notification message..."
                      value={customMessage}
                      onChange={e => setCustomMessage(e.target.value)}
                      maxLength={2000}
                      rows={3}
                      required
                    />
                    <p className="text-right text-xs text-muted-foreground">
                      {2000 - customMessage.length} characters left
                    </p>
                  </div>

                  <Button
                    onClick={handleSend}
                    className="w-full"
                    disabled={isPending || !customMessage.trim()}
                  >
                    {isPending ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Sending...
                      </>
                    ) : (
                      <>
                        <Send className="mr-2 h-4 w-4" />
                        Send Notification
                      </>
                    )}
                  </Button>
                </CardContent>
              </Card>

              {result && (
                <Card>
                  <CardContent className="pt-4">
                    <div className="flex items-center gap-2">
                      {result.failed === 0 ? (
                        <CheckCircle2 className="h-4 w-4 text-green-500" />
                      ) : (
                        <AlertCircle className="h-4 w-4 text-amber-500" />
                      )}
                      <p className="text-sm">
                        Sent to <strong>{result.sent}</strong> of {result.totalCustomers} customers
                        {result.failed > 0 && <span className="text-destructive"> ({result.failed} failed)</span>}
                      </p>
                    </div>
                  </CardContent>
                </Card>
              )}

              <Button
                variant="ghost"
                size="sm"
                className="w-full"
                onClick={() => { setSelected(null); setCustomMessage(''); setResult(null); }}
              >
                ← Choose a different item
              </Button>
            </div>
          ) : (
            <Card className="h-full">
              <CardContent className="flex flex-col items-center justify-center py-12">
                <Search className="h-12 w-12 text-muted-foreground/20 mb-3" />
                <p className="text-sm font-medium text-muted-foreground">Select an item</p>
                <p className="text-xs text-muted-foreground/60 mt-1 text-center max-w-xs">
                  Choose a menu item, deal, or banner from the left panel to send a notification to your customers.
                </p>
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      {/* Mobile: show preview below when selected */}
      {selected && (
        <div className="xl:hidden">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <Bell className="h-4 w-4" />
                Notification Preview
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-start gap-3 rounded-xl border bg-muted/20 p-3">
                {selected.imageUrl ? (
                  <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-lg">
                    <AppImage image={selected.imageUrl} alt="" sizes="56px" fill />
                  </div>
                ) : (
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-muted">
                    <Package className="h-5 w-5 text-muted-foreground/40" />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold">{selected.title}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">{customMessage || selected.message}</p>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="message-mobile">Message *</Label>
                <Textarea
                  id="message-mobile"
                  placeholder="Enter your notification message..."
                  value={customMessage}
                  onChange={e => setCustomMessage(e.target.value)}
                  maxLength={2000}
                  rows={3}
                />
              </div>

              <Button
                onClick={handleSend}
                className="w-full"
                disabled={isPending || !customMessage.trim()}
              >
                {isPending ? (
                  <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Sending...</>
                ) : (
                  <><Send className="mr-2 h-4 w-4" /> Send Notification</>
                )}
              </Button>

              {result && (
                <div className="flex items-center gap-2 text-sm">
                  {result.failed === 0 ? <CheckCircle2 className="h-4 w-4 text-green-500" /> : <AlertCircle className="h-4 w-4 text-amber-500" />}
                  Sent to <strong>{result.sent}</strong> of {result.totalCustomers} customers
                </div>
              )}

              <Button variant="ghost" size="sm" className="w-full" onClick={() => { setSelected(null); setCustomMessage(''); setResult(null); }}>
                ← Choose a different item
              </Button>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
    </PlanFeatureGate>
  );
}

function ItemCard({
  title,
  subtitle,
  imageUrl,
  isSelected,
  onClick,
}: {
  title: string;
  subtitle: string;
  imageUrl: string | null;
  isSelected: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'flex items-center gap-3 rounded-xl border p-3 text-left w-full transition-all hover:shadow-sm',
        isSelected
          ? 'border-primary bg-primary/5 shadow-sm ring-1 ring-primary/20'
          : 'border-border bg-card hover:border-primary/30'
      )}
    >
      {imageUrl ? (
        <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-lg">
          <AppImage image={imageUrl} alt="" sizes="48px" fill />
        </div>
      ) : (
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-muted">
          <Package className="h-5 w-5 text-muted-foreground/40" />
        </div>
      )}
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold truncate">{title}</p>
        {subtitle && <p className="text-xs text-muted-foreground truncate mt-0.5">{subtitle}</p>}
      </div>
      {isSelected && (
        <div className="h-5 w-5 shrink-0 rounded-full bg-primary flex items-center justify-center">
          <CheckCircle2 className="h-3.5 w-3.5 text-primary-foreground" />
        </div>
      )}
    </button>
  );
}
