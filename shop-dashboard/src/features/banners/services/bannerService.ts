import apiClient from '@/lib/apiClient';
import { withoutImageUrl } from '@/src/lib/media/asset';
import { Banner } from '../types';
import { BannerFormData } from '../schemas/bannerSchema';
import { postImage, type UploadResult, type UploadTransfer } from '@/src/lib/media/useImageUpload';

const API_ORIGIN = process.env.NEXT_PUBLIC_API_URL?.trim().replace(/\/+$/, '') ?? '';

type UploadImageResponse = UploadResult;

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
  image: banner.image ? { ...banner.image, src: toAbsoluteUrl(banner.image.src ?? undefined) ?? banner.image.src } : undefined,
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
      ...withoutImageUrl(data),
      shopId,
    });
    return normalizeBanner(unwrapResponse<Banner>(response.data));
  },

  updateBanner: async (
    bannerId: string,
    data: Partial<BannerFormData>
  ): Promise<Banner> => {
    const response = await apiClient.patch(`/banners/${bannerId}`, withoutImageUrl(data));
    return normalizeBanner(unwrapResponse<Banner>(response.data));
  },

  deleteBanner: async (bannerId: string): Promise<void> => {
    await apiClient.delete(`/banners/${bannerId}`);
  },

  uploadImage: async (file: File, transfer?: UploadTransfer): Promise<UploadImageResponse> => {
    const response = await postImage<WrappedResponse<UploadImageResponse> | UploadImageResponse>(apiClient, '/upload/image', file, transfer, {
      params: { folder: 'banners' },
    });
    const upload = unwrapResponse<UploadImageResponse>(response);
    return {
      ...upload,
      url: toAbsoluteUrl(upload.url) ?? upload.url,
    };
  },
};
