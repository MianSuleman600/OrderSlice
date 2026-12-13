// features/shops/api/shopApi.ts
// API service for customer-facing shop endpoints (public, no auth)

import type { ImageData } from '@/src/components/media/AppImage';
import apiClient from '@/lib/apiClient';

// ─── Response shapes from backend controllers ───────────────────────────────
// shops.controller returns: { success, data: { shops, count } }
// shops.controller getBySlug: { success, data: { shop } }
// shops.controller getMenu: { success, data: { categories } }
// shops.controller getBanners: { success, data: { banners } }

export type ShopProfile = {
  shopName: string;
  slug: string | null;
  logoUrl: string | null;
  bannerUrl: string | null;
  banner?: ImageData;
  logo?: ImageData;
  city: string | null;
  description: string | null;
  cuisineType: string | null;
  avgRating: number;
  totalReviews: number;
};

export type ShopSettings = {
  latitude?: number | null;
  longitude?: number | null;
  openingMinutes: number | null;
  closingMinutes: number | null;
  avgPrepTimeMins: number | null;
  minOrderAmount: number | null;
  deliveryFee?: string | number | null;
  freeDeliveryMin?: string | number | null;
  serviceRadiusKm: number | null;
};

export type ShopListItem = {
  id: string;
  isAcceptingOrders: boolean;
  isOpenNow?: boolean;
  distanceKm?: number | null;
  deliveryFee?: string | number | null;
  estimatedDeliveryMinutes?: number | null;
  profile: ShopProfile | null;
  settings: ShopSettings | null;
};

export type IngredientSummary = {
  id: string;
  slug: string;
  nameEn: string;
  nameUr: string;
  imageUrl: string;
  isVeg: boolean | null;
};

export type ShopDetail = {
  id: string;
  shopName: string;
  slug: string | null;
  logoUrl: string | null;
  bannerUrl: string | null;
  banner?: ImageData;
  logo?: ImageData;
  supportPhone: string | null;
  supportEmail: string | null;
  city: string | null;
  addressLine1: string | null;
  description: string | null;
  cuisineType: string | null;
  avgRating: number;
  totalReviews: number;
  isAcceptingOrders: boolean;
  isOpenNow?: boolean;
  settings: {
    timezone: string;
    latitude?: number | null;
    longitude?: number | null;
    openingMinutes: number | null;
    closingMinutes: number | null;
    avgPrepTimeMins: number | null;
    minOrderAmount: number | null;
    deliveryFee?: string | number | null;
    freeDeliveryMin?: string | number | null;
    serviceRadiusKm: number | null;
    autoAcceptOrders: boolean;
    allowPreOrders: boolean;
    showInstructionChips?: boolean;
  } | null;
};

export type MenuItemVariant = {
  id: string;
  sizeName: string;
  servesPeople?: number | null;
  slices?: number | null;
  sellingPrice: string;
  originalPrice: string | null;
};

export type ModifierOption = {
  id:              string;
  name:            string;
  priceAdjustment: string;
  isDefault:       boolean;
  sortOrder:       number;
  ingredient?:     IngredientSummary | null;
};

export type ModifierGroup = {
  id:          string;
  name:        string;
  description: string | null;
  isRequired:  boolean;
  minSelect:   number;
  maxSelect:   number;
  sortOrder:   number;
  options:     ModifierOption[];
};

export type MenuItemIngredient = {
  name: string;
  nameUr?: string | null;
  category: string;
  slug?: string | null;
  imageUrl?: string | null;
  isVeg?: boolean | null;
};

export type MenuItemData = {
  id: string;
  name: string;
  nameUr?: string | null;
  spiceLevel?: number | null;
  description: string | null;
  imageUrl: string | null;
  image?: ImageData;
  displayPrepTime: number;
  displayPriority: number;
  itemBadge: 'featured' | 'bestseller' | 'new' | null;
  hasVariants: boolean;
  sellingPrice: string;
  originalPrice: string | null;
  variants: MenuItemVariant[];
  modifierGroups: ModifierGroup[];
  ingredients?: MenuItemIngredient[];
  variantIngredients?: Record<string, MenuItemIngredient[]>;
  isPopular?: boolean;
  isVegetarian?: boolean;
};

export type CatalogDish = {
  item: Pick<MenuItemData, 'id' | 'name' | 'image' | 'imageUrl' | 'sellingPrice' | 'hasVariants'> & {
    modifierGroups: Pick<ModifierGroup, 'isRequired' | 'minSelect'>[];
  };
  categoryName: string;
  shopId: string;
  shopName: string;
  shopSlug: string;
};

export type MenuCategory = {
  id: string;
  name: string;
  description: string | null;
  imageUrl: string | null;
  image?: ImageData;
  sortOrder: number;
  menuItems: MenuItemData[];
};

export type Banner = {
  id: string;
  title: string;
  subtitle: string | null;
  imageUrl: string | null;
  image?: ImageData;
  linkType: 'menu_item' | 'category' | 'external' | 'none';
  linkId: string | null;
  externalUrl: string | null;
  hasCountdown: boolean;
  countdownEnd: string | null;
  priority: number;
  price?: number | null;
  description?: string | null;
};

export type DealItemData = {
  id: string;
  locked: boolean;
  quantity: number;
  menuItem: {
    id: string;
    name: string;
    sellingPrice: string;
    imageUrl: string | null;
    image?: ImageData;
  };
  variant: {
    id: string;
    sizeName: string;
    sellingPrice: string;
  } | null;
};

export type DealData = {
  id: string;
  title: string;
  description: string | null;
  imageUrl: string | null;
  image?: ImageData;
  dealPrice: string;
  items: DealItemData[];
};

export const shopApi = {
  listShopsPage: async (params: { offset: number; search?: string; zoneId?: string; lat?: number; lng?: number }, signal?: AbortSignal) => {
    const { data } = await apiClient.get<{ data: {
      shops: ShopListItem[];
      pagination: { limit: number; offset: number; total: number };
    } }>('/shops', { params: { ...params, limit: 20 }, signal, baseURL: '/api/v1/customer' });
    return data.data;
  },

  searchDishes: async (params: { offset: number; search: string; zoneId?: string; lat?: number; lng?: number }, signal?: AbortSignal) => {
    const { data } = await apiClient.get<{ data: {
      dishes: CatalogDish[];
      pagination: { limit: number; offset: number; total: number };
    } }>('/menu/search', { params, signal, baseURL: '/api/v1/customer' });
    return data.data;
  },

  listShops: async (search?: string, cuisineType?: string): Promise<ShopListItem[]> => {
    const params: Record<string, string> = {};
    if (search) params.search = search;
    if (cuisineType) params.cuisineType = cuisineType;

    const res = await apiClient.get<{ success: boolean; data: { shops: ShopListItem[]; count: number } }>(
      '/shops', { params, baseURL: '/api/v1/customer' }
    );
    return res.data.data.shops;
  },

  getShopBySlug: async (slug: string): Promise<ShopDetail> => {
    const res = await apiClient.get<{ success: boolean; data: { shop: ShopDetail } }>(
      `/shops/${slug}`, { baseURL: '/api/v1/customer' }
    );
    return res.data.data.shop;
  },

  getShopMenu: async (shopId: string): Promise<{ categories: MenuCategory[]; deals: DealData[] }> => {
    const res = await apiClient.get<{ success: boolean; data: { categories: MenuCategory[]; deals: DealData[] } }>(
      `/shops/${shopId}/menu`, { baseURL: '/api/v1/customer' }
    );
    return res.data.data;
  },

  getShopMenuListing: async (shopId: string, signal?: AbortSignal) => {
    type ListingItem = Omit<MenuItemData, 'modifierGroups'> & {
      modifierGroups: Pick<ModifierGroup, 'id' | 'isRequired' | 'minSelect'>[];
    };
    const res = await apiClient.get<{ data: {
      categories: Array<Omit<MenuCategory, 'menuItems'> & { menuItems: ListingItem[] }>;
      deals: DealData[];
    } }>(`/shops/${shopId}/menu`, { baseURL: '/api/v1/customer', params: { view: 'listing' }, signal });
    return res.data.data;
  },

  getShopBanners: async (shopId: string): Promise<Banner[]> => {
    const res = await apiClient.get<{ success: boolean; data: { banners: Banner[] } }>(
      `/shops/${shopId}/banners`, { baseURL: '/api/v1/customer' }
    );
    return res.data.data.banners;
  },

  // Saved shops
  getSavedShops: async (search?: string, sort?: string): Promise<SavedShop[]> => {
    const params: Record<string, string> = {};
    if (search) params.search = search;
    if (sort) params.sort = sort;
    const res = await apiClient.get<{ success: boolean; data: SavedShop[] }>(
      '/saved', { params, baseURL: '/api/v1/customer' }
    );
    return res.data.data;
  },

  saveShop: async (shopId: string): Promise<{ id: string; shopId: string }> => {
    const res = await apiClient.post<{ success: boolean; data: { id: string; shopId: string } }>(
      '/saved', { shopId }, { baseURL: '/api/v1/customer' }
    );
    return res.data.data;
  },

  unsaveShop: async (shopId: string): Promise<void> => {
    await apiClient.delete(`/saved/${shopId}`, { baseURL: '/api/v1/customer' });
  },

  checkShopSaved: async (shopId: string): Promise<boolean> => {
    const res = await apiClient.get<{ success: boolean; data: { saved: boolean } }>(
      `/saved/check/${shopId}`, { baseURL: '/api/v1/customer' }
    );
    return res.data.data.saved;
  },
};

export type SavedShop = {
  id: string;
  shopId: string;
  savedAt: string;
  shop: {
    id: string;
    slug: string;
    name: string;
    city: string | null;
    cuisineType: string | null;
    description: string | null;
    bannerUrl: string | null;
    banner?: ImageData;
    avgRating: number;
    totalReviews: number;
    isAcceptingOrders: boolean;
    avgPrepTimeMins: number;
    deliveryFee: number;
    minOrderAmount: number;
  };
};
