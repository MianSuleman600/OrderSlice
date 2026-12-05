import type { ImageData } from '@/src/components/media/AppImage';

export type DealItemInput = {
  menuItemId: string;
  variantId?: string | null;
  locked: boolean;
  quantity: number;
};

export type CreateDealData = {
  title: string;
  description?: string | null;
  imageAssetId?: string | null;
  dealPrice: number;
  isActive: boolean;
  items: DealItemInput[];
};

export type UpdateDealData = Partial<CreateDealData>;

export type MenuItemRef = {
  id: string;
  name: string;
  sellingPrice: number;
  imageUrl: string | null;
  image?: ImageData;
};

export type VariantRef = {
  id: string;
  sizeName: string;
  sellingPrice: number;
};

export type DealItem = {
  id: string;
  dealId: string;
  menuItemId: string;
  variantId: string | null;
  locked: boolean;
  quantity: number;
  menuItem: MenuItemRef;
  variant: VariantRef | null;
};

export type Deal = {
  id: string;
  shopId: string;
  title: string;
  description: string | null;
  imageUrl: string | null;
  image?: ImageData;
  imageAssetId?: string | null;
  dealPrice: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  items: DealItem[];
};