import apiClient from "@/lib/apiClient";
import { CategoryFormData } from "../schemas/categorySchema";
import { validateImageFile } from "@/utils/imageValidation";

export type Category = {
  id: string;
  shopId: string;
  name: string;
  description: string | null;
  imageUrl: string | null;
  sortOrder: number;
  isActive: boolean;
  itemCount: number;
  createdAt: string;
  updatedAt: string;
};

export type UploadImageResponse = {
  url: string;
  key: string;
};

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
    const res = await apiClient.post("/categories", { ...data, shopId });
    return res.data?.data ?? res.data;
  },

  updateCategory: async (
    categoryId: string,
    data: Partial<CategoryFormData>,
  ): Promise<Category> => {
    const res = await apiClient.patch(`/categories/${categoryId}`, data);
    return res.data?.data ?? res.data;
  },

  deleteCategory: async (categoryId: string): Promise<void> => {
    await apiClient.delete(`/categories/${categoryId}`);
  },

  uploadImage: async (file: File): Promise<UploadImageResponse> => {
    const check = validateImageFile(file);
    if (!check.valid) throw new Error(check.error);

    const form = new FormData();
    form.append("file", file);
    const res = await apiClient.post(
      "/upload/image?folder=categories",
      form,
      { headers: { "Content-Type": "multipart/form-data" } },
    );
    return res.data?.data ?? res.data;
  },
};
