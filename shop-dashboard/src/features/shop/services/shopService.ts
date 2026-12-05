import apiClient from '@/lib/apiClient';
import {
  ShopProfilePayload,
  UpdateShopProfilePayload,
  TaxDeliveryPayload,
} from '../schemas/shopSchemas';
import { postImage, type UploadResult, type UploadTransfer } from '@/src/lib/media/useImageUpload';


type UploadTarget = 'shop-logo' | 'shop-banner';

export const shopService = {
  getProfile: async (shopId: string): Promise<ShopProfilePayload> => {
    const response = await apiClient.get('/shop/profile', {
      params: { shopId },
    });
    return response.data.profile;
  },

  updateProfile: async (payload: UpdateShopProfilePayload): Promise<ShopProfilePayload> => {
    const { logoUrl: _logoPreview, bannerUrl: _bannerPreview, ...updates } = payload;
    const response = await apiClient.patch('/shop/profile', updates);
    return response.data.profile;
  },

  updateOrderIntake: async (
    shopId: string,
    isAcceptingOrders: boolean
  ): Promise<ShopProfilePayload> => {
    const response = await apiClient.patch('/shop/settings/order-intake', {
      isAcceptingOrders,
    });
    return response.data.profile;
  },

  updateTaxDelivery: async (
    shopId: string,
    payload: TaxDeliveryPayload,
  ): Promise<TaxDeliveryPayload> => {
    const response = await apiClient.patch('/shop/settings/tax-delivery', {
      shopId,
      ...payload,
    });
    return response.data;
  },

  uploadBrandingImage: async (file: File, target: UploadTarget, transfer?: UploadTransfer, _requireAsset = false): Promise<UploadResult> => {
    const body = await postImage<{ data: UploadResult }>(apiClient, '/upload/image', file, transfer, {
      params: { folder: 'shop-branding' },
      fields: { target },
    });
    return body.data;
  },
};
