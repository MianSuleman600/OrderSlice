import apiClient from "@/lib/apiClient";
import type {
  ItemVariant as MenuItemVariant,
  MenuInventoryTrackingMode,
  MenuItem,
} from "../types";
import { postImage, type UploadResult, type UploadTransfer } from "@/src/lib/media/useImageUpload";

type VariantInput = {
  sizeName: string;
  servesPeople?: number;
  slices?: number;
  sellingPrice: number;
  originalPrice?: number;
  isAvailable: boolean;
};

type MenuItemInput = {
  categoryId: string;
  name: string;
  nameUr?: string;
  spiceLevel?: number;
  description?: string;
  hasVariants: boolean;
  basePrice?: number;
  originalBasePrice?: number;
  preparationTime?: number;
  isActive: boolean;
  isFeatured: boolean;
  isBestseller: boolean;
  isNew: boolean;
  displayPriority?: number;
  trackInventory: boolean;
  inventoryTrackingMode?: MenuInventoryTrackingMode;
  inventoryItemId?: string;
  stockQuantity?: number;
  imageUrl?: string | null;
  imageAssetId?: string | null;
  variants?: VariantInput[];
};

export type UploadImageResponse = UploadResult;

function toBackendPayload(data: MenuItemInput): Record<string, unknown> {
  let itemBadge: string | null = null;
  if (data.isFeatured) itemBadge = "featured";
  else if (data.isBestseller) itemBadge = "bestseller";
  else if (data.isNew) itemBadge = "new";

  return {
    categoryId: data.categoryId,
    name: data.name,
    nameUr: data.nameUr?.trim() || null,
    spiceLevel: data.spiceLevel ?? null,
    description: data.description || null,
    sellingPrice: data.hasVariants ? undefined : data.basePrice,
    originalPrice: data.hasVariants ? undefined : (data.originalBasePrice ?? null),
    displayPrepTime: data.preparationTime ?? 20,
    displayPriority: data.displayPriority ?? 0,
    itemBadge,
    isActive: data.isActive ?? true,
    hasVariants: data.hasVariants ?? false,
    trackInventory: data.trackInventory ?? false,
    imageAssetId: data.imageAssetId,
    variants: data.hasVariants
      ? (data.variants ?? []).map((v: VariantInput) => ({
          sizeName: v.sizeName,
          servesPeople: v.servesPeople ?? null,
          slices: v.slices ?? null,
          sellingPrice: v.sellingPrice,
          originalPrice: v.originalPrice ?? null,
          isAvailable: v.isAvailable ?? true,
        }))
      : undefined,
  };
}

const toNumber = (value: unknown, fallback = 0): number => {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string') {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : fallback;
  }
  return fallback;
};

const normalizeVariant = (variant: Partial<MenuItemVariant> & { id: string; sizeName: string; sellingPrice: number }, menuItemId?: string, shopId?: string): MenuItemVariant => {
  return {
    id: variant.id,
    menuItemId: variant.menuItemId ?? menuItemId ?? '',
    shopId: variant.shopId ?? shopId ?? '',
    sizeName: variant.sizeName,
    servesPeople: variant.servesPeople ?? null,
    slices: variant.slices ?? null,
    originalPrice: variant.originalPrice != null ? toNumber(variant.originalPrice) : null,
    sellingPrice: toNumber(variant.sellingPrice),
    isAvailable: variant.isAvailable ?? true,
    createdAt: variant.createdAt ?? new Date().toISOString(),
    updatedAt: variant.updatedAt ?? new Date().toISOString(),
  };
};

const normalizeMenuItem = (item: Partial<MenuItem> & { id: string; shopId: string; categoryId: string; name: string }): MenuItem => {
  const sellingPrice = toNumber(item.sellingPrice ?? item.basePrice);
  const itemBadge = item.itemBadge ?? (item.isFeatured ? 'featured' : item.isBestseller ? 'bestseller' : item.isNew ? 'new' : null);

  return {
    id: item.id,
    shopId: item.shopId,
    categoryId: item.categoryId,
    name: item.name,
    nameUr: item.nameUr ?? null,
    spiceLevel: item.spiceLevel ?? null,
    description: item.description ?? null,
    imageUrl: item.imageUrl ?? item.images?.find((image) => image.isPrimary)?.imageUrl ?? null,
    imageAssetId: item.imageAssetId ?? null,
    image: item.image,
    hasVariants: item.hasVariants ?? false,
    sellingPrice,
    originalPrice: item.originalPrice != null ? toNumber(item.originalPrice) : item.basePrice != null ? toNumber(item.basePrice) : null,
    basePrice: item.basePrice,
    displayPrepTime: item.displayPrepTime ?? item.preparationTime ?? 20,
    preparationTime: item.preparationTime,
    displayPriority: item.displayPriority ?? 0,
    isActive: item.isActive ?? true,
    itemBadge,
    isFeatured: item.isFeatured ?? itemBadge === 'featured',
    isBestseller: item.isBestseller ?? itemBadge === 'bestseller',
    isNew: item.isNew ?? itemBadge === 'new',
    trackInventory: item.trackInventory ?? false,
    inventoryTrackingMode: item.inventoryTrackingMode,
    inventoryItemId: item.inventoryItemId,
    stockQuantity: item.stockQuantity,
    lowStockThreshold: item.lowStockThreshold,
    newUntil: item.newUntil,
    availableDineIn: item.availableDineIn,
    availableTakeaway: item.availableTakeaway,
    availableDelivery: item.availableDelivery,
    rating: item.rating ?? null,
    orderCount: item.orderCount ?? 0,
    variants: item.variants?.map((variant) => normalizeVariant(variant, item.id, item.shopId)) ?? [],
    images: item.images,
    recipe: item.recipe,
    variantRecipes: item.variantRecipes,
    createdAt: item.createdAt ?? new Date().toISOString(),
    updatedAt: item.updatedAt ?? new Date().toISOString(),
  };
};

export const itemService = {
  getMenuItems: async (shopId: string, categoryId?: string): Promise<MenuItem[]> => {
    const params: Record<string, string> = { shopId };
    if (categoryId) params.categoryId = categoryId;

    const res = await apiClient.get<unknown>("/menu-items", { params });
    const payload = res.data as { data?: { items?: MenuItem[] } | MenuItem[] } | MenuItem[];

    if (Array.isArray(payload)) return payload.map((item) => normalizeMenuItem(item));
    const data = (payload as { data?: unknown }).data;
    if (Array.isArray(data)) return data.map((item) => normalizeMenuItem(item as MenuItem));
    const items = (data as { items?: MenuItem[] } | undefined)?.items;
    if (Array.isArray(items)) return items.map((item) => normalizeMenuItem(item));
    return [];
  },

  getMenuItemById: async (menuItemId: string): Promise<MenuItem> => {
    const res = await apiClient.get<unknown>(`/menu-items/${menuItemId}`);
    const payload = res.data as { data?: MenuItem } | MenuItem;
    return normalizeMenuItem((payload as { data?: MenuItem }).data ?? (payload as MenuItem));
  },

  createMenuItem: async (shopId: string, data: MenuItemInput): Promise<MenuItem> => {
    const payload = { ...toBackendPayload(data), shopId };
    const res = await apiClient.post<unknown>("/menu-items", payload);
    const resData = res.data as { data?: MenuItem } | MenuItem;
    return normalizeMenuItem((resData as { data?: MenuItem }).data ?? (resData as MenuItem));
  },

  updateMenuItem: async (menuItemId: string, data: Partial<MenuItemInput>): Promise<MenuItem> => {
    const payload = toBackendPayload(data as MenuItemInput);
    const res = await apiClient.patch<unknown>(`/menu-items/${menuItemId}`, payload);
    const resData = res.data as { data?: MenuItem } | MenuItem;
    return normalizeMenuItem((resData as { data?: MenuItem }).data ?? (resData as MenuItem));
  },

  setMenuItemVisibility: async (menuItemId: string, isActive: boolean): Promise<void> => {
    await apiClient.patch(`/menu-items/${menuItemId}`, { isActive });
  },

  deleteMenuItem: async (menuItemId: string): Promise<void> => {
    await apiClient.delete(`/menu-items/${menuItemId}`);
  },

  getDeletedMenuItems: async (): Promise<MenuItem[]> => {
    const res = await apiClient.get<unknown>('/menu-items/deleted');
    const payload = res.data as { data?: MenuItem[] } | MenuItem[];
    const items = (payload as { data?: MenuItem[] }).data ?? (payload as MenuItem[]);
    return Array.isArray(items) ? items.map((item) => normalizeMenuItem(item)) : [];
  },

  restoreMenuItem: async (menuItemId: string): Promise<MenuItem> => {
    const res = await apiClient.patch<unknown>(`/menu-items/${menuItemId}/restore`);
    const payload = res.data as { data?: MenuItem } | MenuItem;
    return normalizeMenuItem((payload as { data?: MenuItem }).data ?? (payload as MenuItem));
  },

  addVariant: async (
    menuItemId: string,
    data: Omit<MenuItemVariant, "id" | "menuItemId" | "shopId">,
  ): Promise<MenuItemVariant> => {
    const res = await apiClient.post<unknown>(`/menu-items/${menuItemId}/variants`, data);
    const payload = res.data as { data?: MenuItemVariant } | MenuItemVariant;
    return normalizeVariant((payload as { data?: MenuItemVariant }).data ?? (payload as MenuItemVariant));
  },

  updateVariant: async (
    menuItemId: string,
    variantId: string,
    data: Partial<MenuItemVariant>,
  ): Promise<MenuItemVariant> => {
    const res = await apiClient.patch<unknown>(
      `/menu-items/${menuItemId}/variants/${variantId}`,
      data,
    );
    const payload = res.data as { data?: MenuItemVariant } | MenuItemVariant;
    return normalizeVariant((payload as { data?: MenuItemVariant }).data ?? (payload as MenuItemVariant));
  },

  deleteVariant: async (menuItemId: string, variantId: string): Promise<void> => {
    await apiClient.delete(`/menu-items/${menuItemId}/variants/${variantId}`);
  },

  uploadImage: async (file: File, transfer?: UploadTransfer): Promise<UploadImageResponse> => {
    const body = await postImage<{ data: UploadImageResponse } | UploadImageResponse>(apiClient, "/upload/image", file, transfer, {
      params: { folder: "menu-items" },
    });
    return 'data' in body ? body.data : body;
  },
};
