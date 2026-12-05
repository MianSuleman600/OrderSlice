'use client';

import { AppImage } from '@/src/components/media/AppImage';

import { useState, useMemo } from 'react';
import { useDeals, useCreateDeal, useUpdateDeal, useDeleteDeal } from '@/src/features/deals/hooks/useDeals';
import { useShop } from '@/src/features/auth/hooks/useShop';
import { useMenuItems } from '@/src/features/menu/hooks/useMenuItems';
import { Plus, Percent, Tag, Archive, Pencil, Trash2, GripVertical, Loader2, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { LoadingState } from '@/components/ui/loading';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import DealFormDialog from '@/src/features/deals/components/DealFormDialog';
import type { Deal, CreateDealData, UpdateDealData } from '@/src/features/deals/types';

export default function DealsPage() {
  const { shop } = useShop();
  const { data: deals, isLoading } = useDeals();
  const { items: menuItems, isLoading: isMenuLoading } = useMenuItems();
  const createDeal = useCreateDeal();
  const updateDeal = useUpdateDeal();
  const deleteDeal = useDeleteDeal();

  const [searchQuery, setSearchQuery] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editingDeal, setEditingDeal] = useState<Deal | null>(null);
  const [deletingDealId, setDeletingDealId] = useState<string | null>(null);

  const filteredDeals = useMemo(() => {
    if (!deals) return [];
    if (!searchQuery.trim()) return deals;
    const q = searchQuery.toLowerCase();
    return deals.filter(
      (d) => d.title.toLowerCase().includes(q) || (d.description?.toLowerCase().includes(q) ?? false)
    );
  }, [deals, searchQuery]);

  const activeDeals = filteredDeals.filter((d) => d.isActive);
  const inactiveDeals = filteredDeals.filter((d) => !d.isActive);
  const totalItemsInDeals = filteredDeals.reduce((sum, d) => sum + d.items.length, 0);

  const handleCreate = (data: CreateDealData) => {
    createDeal.mutate(data, { onSuccess: () => setFormOpen(false) });
  };

  const handleUpdate = (data: CreateDealData | UpdateDealData) => {
    if (!editingDeal) return;
    updateDeal.mutate({ dealId: editingDeal.id, data }, { onSuccess: () => { setEditingDeal(null); setFormOpen(false); } });
  };

  const handleDelete = () => {
    if (!deletingDealId) return;
    deleteDeal.mutate(deletingDealId, { onSuccess: () => setDeletingDealId(null) });
  };

  const openEdit = (deal: Deal) => {
    setEditingDeal(deal);
    setFormOpen(true);
  };

  const openCreate = () => {
    setEditingDeal(null);
    setFormOpen(true);
  };

  const newDealDisabled = !menuItems?.length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <span className="flex h-2 w-2 rounded-full bg-primary animate-pulse" />
            <p className="text-xs font-black uppercase tracking-wider text-primary">Deals &amp; Combos</p>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">Deals & Combos</h1>
          <p className="text-sm text-muted-foreground">Create bundled deals from your menu items</p>
        </div>
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <span tabIndex={0}>
                <Button onClick={openCreate} disabled={newDealDisabled} className="w-full sm:w-auto">
                  <Plus className="h-4 w-4 mr-1" /> New Deal
                </Button>
              </span>
            </TooltipTrigger>
            {newDealDisabled && (
              <TooltipContent>Add menu items first before creating a deal.</TooltipContent>
            )}
          </Tooltip>
        </TooltipProvider>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4">
        <Card>
          <CardContent className="pt-4 pb-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center"><Percent className="w-5 h-5" /></div>
            <div><p className="text-xs text-muted-foreground">Total Deals</p><p className="text-xl font-bold">{deals?.length ?? 0}</p></div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center"><Tag className="w-5 h-5" /></div>
            <div><p className="text-xs text-muted-foreground">Active</p><p className="text-xl font-bold">{activeDeals.length}</p></div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-muted text-muted-foreground flex items-center justify-center"><Archive className="w-5 h-5" /></div>
            <div><p className="text-xs text-muted-foreground">Inactive</p><p className="text-xl font-bold">{inactiveDeals.length}</p></div>
          </CardContent>
        </Card>
      </div>

      {/* Search */}
      {!isLoading && deals && deals.length > 0 && (
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search deals by name or description..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
          />
        </div>
      )}

      {/* Deals list */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <Card key={i}>
              <CardContent className="pt-4 pb-4 space-y-3 animate-pulse">
                <div className="h-5 w-2/3 bg-muted rounded" />
                <div className="h-3 w-full bg-muted rounded" />
                <div className="h-6 w-1/3 bg-muted rounded" />
                <div className="space-y-1.5">
                  <div className="h-3 w-1/4 bg-muted rounded" />
                  <div className="h-3 w-1/2 bg-muted rounded" />
                  <div className="h-3 w-2/3 bg-muted rounded" />
                </div>
                <div className="flex gap-2 pt-2">
                  <div className="h-8 flex-1 bg-muted rounded" />
                  <div className="h-8 flex-1 bg-muted rounded" />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : !filteredDeals.length ? (
        <Card>
          <CardContent className="py-16 text-center">
            <Percent className="w-12 h-12 mx-auto text-muted-foreground/40 mb-4" />
            <p className="text-lg font-medium text-muted-foreground">
              {searchQuery ? 'No deals match your search' : 'No deals yet'}
            </p>
            <p className="text-sm text-muted-foreground/60 mt-1">
              {searchQuery
                ? 'Try a different search term.'
                : 'Create your first combo deal from menu items'}
            </p>
            {!searchQuery && (
              <Button className="mt-4" onClick={openCreate} disabled={newDealDisabled}>
                <Plus className="h-4 w-4 mr-1" /> Create Deal
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredDeals.map((deal) => {
            const retailTotal = deal.items.reduce((sum, item) => {
              const price = item.variant ? Number(item.variant.sellingPrice) : Number(item.menuItem.sellingPrice);
              return sum + price * item.quantity;
            }, 0);
            const savings = retailTotal - Number(deal.dealPrice);

            return (
              <Card key={deal.id} className={`relative group ${!deal.isActive ? 'opacity-60' : ''}`}>
                <CardContent className="pt-4 pb-4">
                  {(deal.image?.src || deal.imageUrl) && (
                    <AppImage image={deal.image ?? deal.imageUrl} alt={deal.title} aspectRatio="16/9"
                      sizes="(min-width: 1024px) 30vw, (min-width: 768px) 45vw, 92vw" className="mb-3 overflow-hidden rounded-lg" />
                  )}
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="font-semibold truncate">{deal.title}</h3>
                        {deal.isActive ? <Badge variant="default" className="text-[10px]">Active</Badge> : <Badge variant="secondary" className="text-[10px]">Inactive</Badge>}
                      </div>
                      {deal.description && <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{deal.description}</p>}
                    </div>
                  </div>

                  <div className="flex items-baseline gap-2 mb-3">
                    <span className="text-xl font-bold">Rs. {Number(deal.dealPrice).toLocaleString()}</span>
                    <span className="text-sm text-muted-foreground line-through">Rs. {retailTotal.toLocaleString()}</span>
                    {savings > 0 && <Badge variant="outline" className="text-emerald-600 border-emerald-200 bg-emerald-50">Save Rs. {savings.toLocaleString()}</Badge>}
                  </div>

                  <div className="space-y-1.5 mb-3">
                    <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">Includes</p>
                    {deal.items.map((item) => (
                      <div key={item.id} className="flex items-center gap-2 text-xs">
                        <GripVertical className="w-3 h-3 text-muted-foreground/40 shrink-0" />
                        <span className="truncate">{item.quantity}x {item.menuItem.name}</span>
                        {item.variant && <span className="text-muted-foreground shrink-0">({item.variant.sizeName})</span>}
                        {item.locked && <Badge variant="outline" className="text-[9px] h-4 px-1">Locked</Badge>}
                      </div>
                    ))}
                  </div>

                  <div className="flex gap-2 pt-2 border-t">
                    <Button variant="outline" size="sm" className="flex-1" onClick={() => openEdit(deal)}>
                      <Pencil className="h-3 w-3 mr-1" /> Edit
                    </Button>
                    <Button variant="destructive" size="sm" className="flex-1" onClick={() => setDeletingDealId(deal.id)}>
                      <Trash2 className="h-3 w-3 mr-1" /> Delete
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Create/Edit Dialog */}
      <DealFormDialog
        open={formOpen}
        onOpenChange={(open) => { setFormOpen(open); if (!open) setEditingDeal(null); }}
        onSubmit={(data) => editingDeal ? handleUpdate(data) : handleCreate(data as CreateDealData)}
        deal={editingDeal}
        menuItems={menuItems ?? []}
        isPending={createDeal.isPending || updateDeal.isPending}
      />

      {/* Delete Confirmation */}
      <AlertDialog open={!!deletingDealId} onOpenChange={(open) => !open && setDeletingDealId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Deal</AlertDialogTitle>
            <AlertDialogDescription>Are you sure you want to delete this deal? This action cannot be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} disabled={deleteDeal.isPending} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              {deleteDeal.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : null} Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
