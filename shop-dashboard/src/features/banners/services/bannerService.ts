import apiClient from '@/lib/apiClient';
import { Banner } from '../types';
import { BannerFormData } from '../schemas/bannerSchema';
import { validateImageFile } from '@/utils/imageValidation';

const API_ORIGIN = process.env.NEXT_PUBLIC_API_URL?.trim().replace(/\/+$/, '') ?? '';

type UploadImageResponse = {
  url: string;
  key: string;
};

type WrappedResponse<T> = {
  data?: T;
};

const unwrapResponse = <T>(payload: WrappedResponse<T> | T): T => {
  if (payload && typeof payload === 'object' && 'data' in (payload as WrappedResponse<T>)) {
    const wrapped = payload as WrappedResponse<T>;
    if (wrapped.data !== undefined) {
      return wrapped.data;
    }
  }
  return payload as T;
};

const toAbsoluteUrl = (value?: string): string | undefined => {
  if (!value) return value;
  if (/^https?:\/\//i.test(value) || value.startsWith('data:') || value.startsWith('blob:')) {
    return value;
  }
  if (value.startsWith('/')) {
    return API_ORIGIN ? `${API_ORIGIN}${value}` : value;
  }
  return API_ORIGIN ? `${API_ORIGIN}/${value.replace(/^\/+/, '')}` : value;
};

const normalizeBanner = (banner: Banner): Banner => ({
  ...banner,
  imageUrl: toAbsoluteUrl(banner.imageUrl) ?? banner.imageUrl,
});

const normalizePriority = (value: unknown): number => {
  if (typeof value === 'number') return value;
  const coerced = Number(value);
  return Number.isFinite(coerced) ? coerced : 1;
};

export const bannerService = {
  getBanners: async (shopId: string): Promise<Banner[]> => {
    const response = await apiClient.get('/banners', {
      params: { shopId },
    });
    return unwrapResponse<Banner[]>(response.data).map(normalizeBanner);
  },

  getBanner: async (bannerId: string): Promise<Banner> => {
    const response = await apiClient.get(`/banners/${bannerId}`);
    return normalizeBanner(unwrapResponse<Banner>(response.data));
  },

  createBanner: async (shopId: string, data: BannerFormData): Promise<Banner> => {
    const response = await apiClient.post('/banners', {
      ...data,
      shopId,
    });
    return normalizeBanner(unwrapResponse<Banner>(response.data));
  },

  updateBanner: async (
    bannerId: string,
    data: Partial<BannerFormData>
  ): Promise<Banner> => {
    const response = await apiClient.patch(`/banners/${bannerId}`, data);
    return normalizeBanner(unwrapResponse<Banner>(response.data));
  },

  deleteBanner: async (bannerId: string): Promise<void> => {
    await apiClient.delete(`/banners/${bannerId}`);
  },

  uploadImage: async (file: File): Promise<UploadImageResponse> => {
    const check = validateImageFile(file);
    if (!check.valid) throw new Error(check.error);

    const formData = new FormData();
    formData.append('file', file);
    formData.append('folder', 'banners');

    const response = await apiClient.post('/upload/image', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });

    const upload = unwrapResponse<UploadImageResponse>(response.data);
    return {
      ...upload,
      url: toAbsoluteUrl(upload.url) ?? upload.url,
    };
  },
};
