import { InventoryUnit } from '@/src/features/inventory/types';

export type MenuInventoryTrackingMode = 'manual' | 'linked_item' | 'recipe';

export interface MenuRecipeIngredientDraft {
  inventoryItemId: string;
  quantity: number;
  unit: InventoryUnit;
  wastageFactor: number;
  isCritical: boolean;
  sortOrder: number;
}

export interface MenuRecipeDraft {
  yieldQuantity: number;
  prepTimeMinutes?: number;
  isActive: boolean;
  instructions?: string;
  internalNotes?: string;
  ingredients: MenuRecipeIngredientDraft[];
}

export interface Category {
  id: string;
  shopId: string;
  name: string;
  description?: string | null;
  imageUrl: string | null;
  isActive: boolean;
  sortOrder: number;
  itemCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface ItemVariant {
  id: string;
  menuItemId: string;
  shopId: string;
  sizeName: string;
  originalPrice?: number | null;
  sellingPrice: number;
  commissionAmount?: number;
  customerPrice?: number;
  isAvailable: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ItemImage {
  id: string;
  itemId: string;
  imageUrl: string;
  isPrimary: boolean;
  displayOrder: number;
}

export interface MenuItem {
  id: string;
  shopId: string;
  categoryId: string;
  name: string;
  description?: string | null;
  imageUrl: string | null;
  hasVariants: boolean;
  sellingPrice: number;
  originalPrice: number | null;
  commissionAmount?: number;
  customerPrice?: number;
  basePrice?: number;
  displayPrepTime: number | null;
  preparationTime?: number;
  displayPriority: number;
  isActive: boolean;
  itemBadge: 'featured' | 'bestseller' | 'new' | null;
  isFeatured?: boolean;
  isBestseller?: boolean;
  isNew?: boolean;
  trackInventory: boolean;
  inventoryTrackingMode?: MenuInventoryTrackingMode;
  inventoryItemId?: string;
  stockQuantity?: number;
  lowStockThreshold?: number;
  newUntil?: string;
  availableDineIn?: boolean;
  availableTakeaway?: boolean;
  availableDelivery?: boolean;
  rating?: number | null;
  orderCount?: number;
  variants?: ItemVariant[];
  images?: ItemImage[];
  recipe?: MenuRecipeDraft;
  variantRecipes?: MenuRecipeDraft[];
  createdAt: string;
  updatedAt: string;
}
