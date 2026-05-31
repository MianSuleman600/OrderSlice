// src/providers/CartContext.tsx
'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, Trash2 } from 'lucide-react';
import { cartApi } from '@/features/orders/api/cartApi';
import { useCustomer } from '@/features/auth/hooks/useCustomer';
import { useAuthModal } from '@/src/providers/AuthModalProvider';
import { enqueue } from '@/lib/queueStore';
import { initOfflineSync } from '@/lib/offlineSync';
import type { Cart, CartItem, AddCartItemPayload } from '@/features/orders/types';

// ─── Types ─────────────────────────────────────────────────────────────────────

type CartContextType = {
  cart: Cart | null;
  isLoading: boolean;
  cartCount: number;
  cartTotal: number;
  shopName: string | null;
  /** Async — resolves after item is added, rejects if user cancels shop-switch or on API error */
  addItem: (data: AddCartItemPayload) => Promise<void>;
  updateItemQty: (itemId: string, qty: number) => void;
  removeItem: (itemId: string) => void;
  clearCart: () => void;
  isAdding: boolean;
};

// ─── Clear Cart Confirmation Dialog ──────────────────────────────────────────────

function ClearCartDialog({
  open,
  onConfirm,
  onCancel,
  shopName,
}: {
  open: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  shopName: string | null;
}) {
  if (!open) return null;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[9999] flex items-end justify-center p-4 sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="clear-cart-title"
    >
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onCancel} />
      <motion.div
        initial={{ opacity: 0, y: 40, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 20, scale: 0.97 }}
        transition={{ type: 'spring', stiffness: 400, damping: 30 }}
        className="relative w-full max-w-sm rounded-3xl border border-neutral-100 bg-white p-6 shadow-2xl"
      >
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-red-50">
          <Trash2 className="h-6 w-6 text-red-500" />
        </div>
        <h2 id="clear-cart-title" className="text-[17px] font-bold text-neutral-900">Clear cart?</h2>
        <p className="mt-2 text-[14px] leading-6 text-neutral-500">
          This will remove all {shopName ? `items from ${shopName}` : 'items in your cart'}. This action cannot be undone.
        </p>
        <div className="mt-6 flex flex-col gap-2">
          <button
            type="button"
            onClick={onConfirm}
            className="w-full rounded-full bg-red-500 py-3 text-[13px] font-bold text-white shadow-md shadow-red-500/25 transition hover:bg-red-600"
          >
            Yes, clear cart
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="w-full rounded-full border border-neutral-200 bg-white py-3 text-[13px] font-semibold text-neutral-500 transition hover:bg-neutral-50"
          >
            Keep items
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}

// ─── Context ────────────────────────────────────────────────────────────────────

const CartContext = createContext<CartContextType | null>(null);

// ─── Shop-switch confirmation dialog ────────────────────────────────────────────

type PendingSwitch = {
  fromShopName: string;
  resolve: (action: 'replace' | 'separate') => void;
  reject: (reason?: any) => void;
};

function ShopSwitchDialog({
  pending,
  onConfirm,
  onOrderSeparately,
  onCancel,
}: {
  pending: PendingSwitch;
  onConfirm: () => void;
  onOrderSeparately: () => void;
  onCancel: () => void;
}) {
  const dialogRef = useRef<HTMLDivElement>(null);

  // Escape key
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onCancel();
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onCancel]);

  // Focus first button on mount
  useEffect(() => {
    const timer = setTimeout(() => {
      dialogRef.current?.querySelector<HTMLButtonElement>('button')?.focus();
    }, 50);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div
      ref={dialogRef}
      className="fixed inset-0 z-[9999] flex items-end justify-center p-4 sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="shop-switch-title"
    >
      {/* Backdrop */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="absolute inset-0 bg-black/50 backdrop-blur-sm"
        onClick={onCancel}
      />

      {/* Panel */}
      <motion.div
        initial={{ opacity: 0, y: 40, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 20, scale: 0.97 }}
        transition={{ type: 'spring', stiffness: 400, damping: 30 }}
        className="relative w-full max-w-sm rounded-3xl border border-neutral-100 bg-white p-6 shadow-2xl"
      >
        {/* Icon */}
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50">
          <AlertTriangle className="h-6 w-6 text-amber-500" />
        </div>

        <h2 id="shop-switch-title" className="text-[17px] font-bold text-neutral-900">
          Multiple shops?
        </h2>
        <p className="mt-2 text-[14px] leading-6 text-neutral-500">
          Your cart has items from{' '}
          <span className="font-semibold text-neutral-700">{pending.fromShopName}</span>. You can
          replace them or order from both shops separately.
        </p>

        <div className="mt-6 flex flex-col gap-2">
          <button
            type="button"
            onClick={onConfirm}
            className="w-full rounded-full bg-orange-500 py-3 text-[13px] font-bold text-white shadow-md shadow-orange-500/25 transition hover:bg-orange-600"
          >
            Replace cart
          </button>
          <button
            type="button"
            onClick={onOrderSeparately}
            className="w-full rounded-full border border-orange-200 bg-orange-50 py-3 text-[13px] font-bold text-orange-700 transition hover:bg-orange-100"
          >
            Order separately
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="w-full rounded-full border border-neutral-200 bg-white py-3 text-[13px] font-semibold text-neutral-500 transition hover:bg-neutral-50"
          >
            Keep current cart
          </button>
        </div>
      </motion.div>
    </div>
  );
}

// ─── Provider ───────────────────────────────────────────────────────────────────

export function CartProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const { isAuthenticated } = useCustomer();
  const { showAuthModal } = useAuthModal();
  const [switchPending, setSwitchPending] = useState<PendingSwitch | null>(null);
  const [clearCartConfirm, setClearCartConfirm] = useState(false);

  // Init offline queue sync on mount
  useEffect(() => initOfflineSync(), []);

  // Keep a stable ref so addItem closure always reads current cart
  const cartRef = useRef<Cart | null>(null);

  // ── Cart query ──────────────────────────────────────────────────────────────

  const cartQuery = useQuery({
    queryKey: ['customer-cart'],
    queryFn: cartApi.getCart,
    enabled: isAuthenticated,
    staleTime: 1000 * 60,
    refetchOnWindowFocus: false, // avoid unexpected refetches while user is interacting
  });

  const cart = cartQuery.data ?? null;
  cartRef.current = cart;

  const cartCount = cart?.items.reduce((sum, i) => sum + i.quantity, 0) ?? 0;
  const cartTotal =
    cart?.items.reduce((sum, i) => sum + Number(i.unitPrice) * i.quantity, 0) ?? 0;
  const shopName = cart?.shop?.profile?.shopName ?? null;

  const invalidate = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ['customer-cart'] });
  }, [queryClient]);

  // ── Helpers ─────────────────────────────────────────────────────────────────

  function tempId() {
    return `temp_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
  }

  function cancelAndSnapshot() {
    queryClient.cancelQueries({ queryKey: ['customer-cart'] });
    return queryClient.getQueryData<Cart>(['customer-cart']);
  }

  function setCart(updater: (prev: Cart | undefined) => Cart | undefined) {
    queryClient.setQueryData<Cart>(['customer-cart'], updater);
  }

  // ── Mutations with optimistic updates + offline queue ──────────────────────

  const addMutation = useMutation({
    mutationFn: cartApi.addItem,
    onMutate: async (data) => {
      const prev = cancelAndSnapshot();
      if (!prev) return { prev };

      const optimistic: CartItem = {
        id: tempId(),
        cartId: prev.id,
        menuItemId: data.menuItemId,
        variantId: data.variantId ?? null,
        dealId: data.dealId ?? null,
        name: data.name,
        sizeName: data.sizeName ?? null,
        unitPrice: String(data.unitPrice),
        quantity: data.quantity,
        notes: data.notes ?? null,
        dealSnapshot: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      setCart((old) =>
        old ? { ...old, items: [...old.items, optimistic] } : old,
      );

      return { prev };
    },
    onError: (error: Error, _vars, ctx) => {
      if (ctx?.prev) setCart(() => ctx.prev);
      // Queue for retry when offline
      if (!navigator.onLine) {
        enqueue({ type: 'addItem', payload: _vars });
        toast('Item queued — will sync when online', { icon: '📡' });
      } else {
        toast.error(error.message || 'Failed to add item.');
      }
    },
    onSettled: () => invalidate(),
  });

  const updateMutation = useMutation({
    mutationFn: ({ itemId, quantity }: { itemId: string; quantity: number }) =>
      cartApi.updateItem(itemId, quantity),
    onMutate: async ({ itemId, quantity }) => {
      const prev = cancelAndSnapshot();
      if (!prev) return { prev };

      setCart((old) => {
        if (!old) return old;
        return {
          ...old,
          items: old.items.map((i) =>
            i.id === itemId ? { ...i, quantity, updatedAt: new Date().toISOString() } : i,
          ),
        };
      });

      return { prev };
    },
    onError: (error: Error, _vars, ctx) => {
      if (ctx?.prev) setCart(() => ctx.prev);
      if (!navigator.onLine) {
        enqueue({ type: 'updateItem', itemId: _vars.itemId, quantity: _vars.quantity });
      } else {
        toast.error(error.message || 'Failed to update quantity.');
      }
    },
    onSettled: () => invalidate(),
  });

  const removeMutation = useMutation({
    mutationFn: (itemId: string) => cartApi.removeItem(itemId),
    onMutate: async (itemId) => {
      const prev = cancelAndSnapshot();
      if (!prev) return { prev };

      // Store the removed item for potential undo
      const removedItem = prev.items.find((i) => i.id === itemId);

      setCart((old) =>
        old ? { ...old, items: old.items.filter((i) => i.id !== itemId) } : old,
      );

      return { prev, removedItem };
    },
    onSuccess: (_data, _itemId, ctx) => {
      if (ctx?.removedItem) {
        const item = ctx.removedItem;
        toast(
          (t) => {
            const handleUndo = () => {
              cartApi.addItem({
                menuItemId: item.menuItemId,
                shopId: cartRef.current?.shopId ?? '',
                quantity: item.quantity,
                name: item.name,
                unitPrice: Number(item.unitPrice),
                variantId: item.variantId ?? undefined,
                dealId: item.dealId ?? undefined,
                sizeName: item.sizeName ?? undefined,
                notes: item.notes ?? undefined,
              }).then(() => invalidate()).catch(() => invalidate());
              toast.dismiss(t.id);
            };
            return (
              <div className="flex items-center gap-3">
                <span className="text-sm">{item.name} removed</span>
                <button
                  type="button"
                  onClick={handleUndo}
                  className="rounded-md bg-primary px-3 py-1 text-xs font-bold text-white hover:bg-primary/90"
                >
                  Undo
                </button>
              </div>
            );
          },
          { duration: 5000 },
        );
      }
    },
    onError: (error: Error, _itemId, ctx) => {
      if (ctx?.prev) setCart(() => ctx.prev);
      if (!navigator.onLine) {
        enqueue({ type: 'removeItem', itemId: _itemId });
      } else {
        toast.error(error.message || 'Failed to remove item.');
      }
    },
    onSettled: () => invalidate(),
  });

  const clearMutation = useMutation({
    mutationFn: cartApi.clearCart,
    onMutate: async () => {
      const prev = cancelAndSnapshot();
      if (!prev) return { prev };

      setCart((old) =>
        old ? { ...old, items: [] } : old,
      );

      return { prev };
    },
    onError: (error: Error, _vars, ctx) => {
      if (ctx?.prev) setCart(() => ctx.prev);
      if (!navigator.onLine) {
        enqueue({ type: 'clearCart' });
      } else {
        toast.error(error.message || 'Failed to clear cart.');
      }
    },
    onSettled: () => invalidate(),
  });

  // ── addItem — async, awaitable, no window.confirm ───────────────────────────

  const addItem = useCallback(
    async (data: AddCartItemPayload): Promise<void> => {
      // Auth gate: unauthenticated users get a sign-in modal via shared AuthModalProvider
      if (!isAuthenticated) {
        await showAuthModal('login');
        // Check if user actually logged in or dismissed
        if (!queryClient.getQueryData(['auth-user'])) return;
      }

      const currentCart = cartRef.current;

      // Shop-switch guard: show a proper modal and await user's decision
      if (
        currentCart &&
        currentCart.shopId !== data.shopId &&
        currentCart.items.length > 0
      ) {
        const action = await new Promise<'replace' | 'separate'>((resolve, reject) => {
          setSwitchPending({
            fromShopName: currentCart.shop?.profile?.shopName ?? 'another shop',
            resolve,
            reject,
          });
        });
        // If user chose to replace, the current cart gets cleared by the backend
        // when the new item is added. For "separate", we still clear the cart
        // — orders are linked via group order logic on the backend when placed.
      }

      // Use mutateAsync so the caller can await completion and catch API errors
      await addMutation.mutateAsync(data);
    },
    [addMutation, isAuthenticated, showAuthModal],
  );

  // ── Shop-switch dialog handlers ─────────────────────────────────────────────

  function handleSwitchConfirm() {
    const pending = switchPending;
    setSwitchPending(null);
    pending?.resolve('replace');
  }

  function handleOrderSeparately() {
    const pending = switchPending;
    setSwitchPending(null);
    pending?.resolve('separate');
  }

  function handleSwitchCancel() {
    const pending = switchPending;
    setSwitchPending(null);
    pending?.reject(new Error('Cart switch cancelled'));
  }

  // ── Other handlers ──────────────────────────────────────────────────────────

  const updateItemQty = useCallback(
    (itemId: string, qty: number) => {
      if (qty <= 0) {
        removeMutation.mutate(itemId);
      } else {
        updateMutation.mutate({ itemId, quantity: qty });
      }
    },
    [updateMutation, removeMutation],
  );

  const removeItem = useCallback(
    (itemId: string) => removeMutation.mutate(itemId),
    [removeMutation],
  );

  const clearCart = useCallback(() => {
    setClearCartConfirm(true);
  }, []);

  const handleClearCartConfirm = useCallback(() => {
    setClearCartConfirm(false);
    clearMutation.mutate();
  }, [clearMutation]);

  const handleClearCartCancel = useCallback(() => {
    setClearCartConfirm(false);
  }, []);

  // ── Render ──────────────────────────────────────────────────────────────────

  return (
    <CartContext.Provider
      value={{
        cart,
        isLoading: cartQuery.isLoading,
        cartCount,
        cartTotal,
        shopName,
        addItem,
        updateItemQty,
        removeItem,
        clearCart,
        isAdding: addMutation.isPending,
      }}
    >
      {children}

        {/* Shop-switch confirmation dialog — rendered at provider level, above all content */}
        <AnimatePresence>
          {switchPending && (
            <ShopSwitchDialog
              pending={switchPending}
              onConfirm={handleSwitchConfirm}
              onOrderSeparately={handleOrderSeparately}
              onCancel={handleSwitchCancel}
            />
          )}
        </AnimatePresence>

        {/* Clear cart confirmation dialog */}
        <AnimatePresence>
          {clearCartConfirm && (
            <ClearCartDialog
              open={clearCartConfirm}
              onConfirm={handleClearCartConfirm}
              onCancel={handleClearCartCancel}
              shopName={shopName}
            />
          )}
        </AnimatePresence>
    </CartContext.Provider>
  );
}

// ─── Hook ───────────────────────────────────────────────────────────────────────

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used within CartProvider');
  return ctx;
}