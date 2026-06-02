import axios from 'axios';
import apiClient from '@/lib/apiClient';
import {
  ShopProfilePayload,
  UpdateShopProfilePayload,
  TaxDeliveryPayload,
} from '../schemas/shopSchemas';
import { validateImageFile } from '@/utils/imageValidation';

const FILEDOG_UPLOAD_URL = process.env.NEXT_PUBLIC_FILEDOG_UPLOAD_URL;

type UploadTarget = 'shop-logo' | 'shop-banner';

export const shopService = {
  getProfile: async (shopId: string): Promise<ShopProfilePayload> => {
    const response = await apiClient.get('/shop/profile', {
      params: { shopId },
    });
    return response.data.profile;
  },

  updateProfile: async (payload: UpdateShopProfilePayload): Promise<ShopProfilePayload> => {
    const response = await apiClient.patch('/shop/profile', payload);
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

  uploadBrandingImage: async (
    file: File,
    target: UploadTarget
  ): Promise<{ url: string; key: string }> => {
    const check = validateImageFile(file);
    if (!check.valid) throw new Error(check.error);

    const formData = new FormData();
    formData.append('file', file);
    formData.append('folder', 'shop-branding');
    formData.append('target', target);

    if (FILEDOG_UPLOAD_URL) {
      const filedogResponse = await axios.post(FILEDOG_UPLOAD_URL, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      return filedogResponse.data;
    }

    const response = await apiClient.post('/upload/image?folder=shop-branding', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data.data;
  },
};
