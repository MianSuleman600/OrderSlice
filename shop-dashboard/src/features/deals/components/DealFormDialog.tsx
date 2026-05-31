'use client';

import { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Loader2, Plus, X, GripVertical, Lock, Unlock } from 'lucide-react';
import type { Deal, CreateDealData, UpdateDealData, DealItemInput, MenuItemRef } from '@/src/features/deals/types';

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (data: CreateDealData | UpdateDealData) => void;
  deal?: Deal | null;
  menuItems: any[];
  isPending: boolean;
};

export default function DealFormDialog({ open, onOpenChange, onSubmit, deal, menuItems, isPending }: Props) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dealPrice, setDealPrice] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [items, setItems] = useState<DealItemInput[]>([]);

  useEffect(() => {
    if (deal) {
      setTitle(deal.title);
      setDescription(deal.description ?? '');
      setDealPrice(String(Number(deal.dealPrice)));
      setIsActive(deal.isActive);
      setItems(deal.items.map((i) => ({ menuItemId: i.menuItemId, variantId: i.variantId, locked: i.locked, quantity: i.quantity })));
    } else {
      setTitle('');
      setDescription('');
      setDealPrice('');
      setIsActive(true);
      setItems([]);
    }
  }, [deal, open]);

  const addItem = (menuItemId: string) => {
    if (items.some((i) => i.menuItemId === menuItemId)) return;
    setItems([...items, { menuItemId, variantId: null, locked: false, quantity: 1 }]);
  };

  const removeItem = (index: number) => {
    setItems(items.filter((_, i) => i !== index));
  };

  const updateItem = (index: number, updates: Partial<DealItemInput>) => {
    setItems(items.map((item, i) => (i === index ? { ...item, ...updates } : item)));
  };

  const handleSubmit = () => {
    if (!title.trim() || !dealPrice || items.length === 0) return;
    onSubmit({
      title: title.trim(),
      description: description.trim() || null,
      dealPrice: Number(dealPrice),
      isActive,
      items,
    });
  };

  const retailTotal = items.reduce((sum, item) => {
    const menuItem = menuItems.find((m: any) => m.id === item.menuItemId);
    if (!menuItem) return sum;
    if (item.variantId) {
      const variant = menuItem.variants?.find((v: any) => v.id === item.variantId);
      return sum + (variant ? Number(variant.sellingPrice) : 0) * item.quantity;
    }
    return sum + Number(menuItem.sellingPrice) * item.quantity;
  }, 0);

  const savings = retailTotal - (Number(dealPrice) || 0);

  const availableItems = menuItems.filter((m: any) => !items.some((i) => i.menuItemId === m.id));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{deal ? 'Edit Deal' : 'Create Deal'}</DialogTitle>
          <DialogDescription>Bundle menu items into a fixed-price deal for customers</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="title">Title</Label>
              <Input id="title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Family Combo" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="price">Deal Price (Rs.)</Label>
              <Input id="price" type="number" min="0" step="0.01" value={dealPrice} onChange={(e) => setDealPrice(e.target.value)} placeholder="1299" />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="desc">Description (optional)</Label>
            <Textarea id="desc" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Brief description of the deal..." rows={2} />
          </div>

          <div className="flex items-center gap-2">
            <Switch id="active" checked={isActive} onCheckedChange={setIsActive} />
            <Label htmlFor="active">Active</Label>
          </div>

          {/* Deal Items */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Items in Deal</Label>
              {retailTotal > 0 && (
                <div className="text-xs text-muted-foreground">
                  Retail: <span className="line-through">Rs. {retailTotal.toLocaleString()}</span>
                  {savings > 0 && <span className="text-emerald-600 ml-2">Save Rs. {savings.toLocaleString()}</span>}
                </div>
              )}
            </div>

            {items.length === 0 && (
              <p className="text-xs text-muted-foreground py-2">No items added yet. Select items below.</p>
            )}

            {items.map((item, index) => {
              const menuItem = menuItems.find((m: any) => m.id === item.menuItemId);
              return (
                <div key={item.menuItemId} className="flex items-center gap-2 rounded-lg border p-2.5">
                  <GripVertical className="w-4 h-4 text-muted-foreground/40 shrink-0" />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium truncate">{menuItem?.name ?? 'Unknown'}</span>
                      <button type="button" onClick={() => updateItem(index, { locked: !item.locked })} className="text-muted-foreground hover:text-foreground">
                        {item.locked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                      </button>
                    </div>
                    <div className="flex items-center gap-2 mt-1">
                      <Input type="number" min="1" value={item.quantity} onChange={(e) => updateItem(index, { quantity: Math.max(1, Number(e.target.value)) })} className="h-7 w-16 text-xs" />
                      {menuItem?.hasVariants && menuItem.variants?.length > 0 && (
                        <select
                          value={item.variantId ?? ''}
                          onChange={(e) => updateItem(index, { variantId: e.target.value || null })}
                          className="h-7 text-xs rounded border border-input bg-background px-2"
                        >
                          <option value="">Any variant</option>
                          {menuItem.variants.map((v: any) => (
                            <option key={v.id} value={v.id}>{v.sizeName} (Rs. {Number(v.sellingPrice).toLocaleString()})</option>
                          ))}
                        </select>
                      )}
                    </div>
                  </div>
                  <button type="button" onClick={() => removeItem(index)} className="shrink-0 text-muted-foreground hover:text-destructive">
                    <X className="w-4 h-4" />
                  </button>
                </div>
              );
            })}

            {/* Add item dropdown */}
            {availableItems.length > 0 && (
              <select
                value=""
                onChange={(e) => { if (e.target.value) addItem(e.target.value); }}
                className="w-full h-9 text-sm rounded-lg border border-input bg-background px-3"
              >
                <option value="">+ Add menu item...</option>
                {availableItems.map((m: any) => (
                  <option key={m.id} value={m.id}>
                    {m.name} — Rs. {Number(m.sellingPrice).toLocaleString()}
                    {m.hasVariants ? ' (has variants)' : ''}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isPending}>Cancel</Button>
          <Button onClick={handleSubmit} disabled={!title.trim() || !dealPrice || items.length === 0 || isPending}>
            {isPending ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : null}
            {deal ? 'Update Deal' : 'Create Deal'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}