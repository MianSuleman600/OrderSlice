import type { ImageData } from '@/src/components/media/AppImage';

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
  image?: ImageData;
  imageAssetId?: string | null;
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
  servesPeople?: number | null;
  slices?: number | null;
  originalPrice?: number | null;
  sellingPrice: number;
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

export interface IngredientLibraryItem {
  id: string;
  slug: string;
  nameEn: string;
  nameUr: string;
  imageUrl: string;
  isVeg: boolean | null;
}

export interface ModifierOption {
  id:              string;
  name:            string;
  priceAdjustment: number;
  isDefault:       boolean;
  isAvailable:     boolean;
  sortOrder:       number;
  ingredientId?:   string | null;
  ingredient?:     IngredientLibraryItem | null;
}

export interface ModifierGroup {
  id:          string;
  menuItemId:  string;
  name:        string;
  description: string | null;
  isRequired:  boolean;
  minSelect:   number;
  maxSelect:   number;
  sortOrder:   number;
  isActive:    boolean;
  options:     ModifierOption[];
}

export interface MenuItem {
  id: string;
  shopId: string;
  categoryId: string;
  name: string;
  nameUr?: string | null;
  spiceLevel?: number | null;
  description?: string | null;
  imageUrl: string | null;
  image?: ImageData;
  imageAssetId?: string | null;
  hasVariants: boolean;
  sellingPrice: number;
  originalPrice: number | null;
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
  category?: { id: string; name: string } | null;
  variants?: ItemVariant[];
  images?: ItemImage[];
  recipe?: MenuRecipeDraft;
  variantRecipes?: MenuRecipeDraft[];
  createdAt: string;
  updatedAt: string;
}
