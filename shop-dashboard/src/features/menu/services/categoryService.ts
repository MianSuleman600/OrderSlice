import apiClient from "@/lib/apiClient";
import { withoutImageUrl } from "@/src/lib/media/asset";
import { CategoryFormData } from "../schemas/categorySchema";
import { postImage, type UploadResult, type UploadTransfer } from "@/src/lib/media/useImageUpload";

export type Category = {
  id: string;
  shopId: string;
  name: string;
  description: string | null;
  imageUrl: string | null;
  imageAssetId?: string | null;
  sortOrder: number;
  isActive: boolean;
  itemCount: number;
  createdAt: string;
  updatedAt: string;
};

export type UploadImageResponse = UploadResult;

export const categoryService = {
  getCategories: async (shopId: string): Promise<Category[]> => {
    const res = await apiClient.get("/categories", { params: { shopId } });
    const outer = res.data?.data;
    if (outer?.items && Array.isArray(outer.items)) {
      return outer.items.map((c: Category) => ({ ...c, itemCount: c.itemCount ?? 0 }));
    }
    if (Array.isArray(outer)) return outer;
    if (Array.isArray(res.data)) return res.data;
    return [];
  },

  getCategory: async (categoryId: string): Promise<Category> => {
    const res = await apiClient.get(`/categories/${categoryId}`);
    return res.data?.data ?? res.data;
  },

  createCategory: async (shopId: string, data: CategoryFormData): Promise<Category> => {
    const res = await apiClient.post("/categories", { ...withoutImageUrl(data), shopId });
    return res.data?.data ?? res.data;
  },

  updateCategory: async (
    categoryId: string,
    data: Partial<CategoryFormData>,
  ): Promise<Category> => {
    const res = await apiClient.patch(`/categories/${categoryId}`, withoutImageUrl(data));
    return res.data?.data ?? res.data;
  },

  deleteCategory: async (categoryId: string): Promise<void> => {
    await apiClient.delete(`/categories/${categoryId}`);
  },

  uploadImage: async (file: File, transfer?: UploadTransfer): Promise<UploadImageResponse> => {
    const body = await postImage<{ data: UploadImageResponse } | UploadImageResponse>(apiClient, "/upload/image", file, transfer, {
      params: { folder: "categories" },
    });
    return 'data' in body ? body.data : body;
  },
};
