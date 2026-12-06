import apiClient from "@/lib/apiClient";
import type { IngredientLibraryItem, ModifierGroup, ModifierOption } from "../types";

const base = (menuItemId: string) => `/menu-items/${menuItemId}/modifier-groups`;

type CreateGroupPayload = {
  name: string;
  description?: string;
  isRequired: boolean;
  minSelect: number;
  maxSelect: number;
  sortOrder?: number;
  isActive?: boolean;
  options: Array<{
    name: string;
    priceAdjustment: number;
    isDefault: boolean;
    isAvailable: boolean;
    sortOrder?: number;
    ingredientId?: string | null;
  }>;
};

type UpdateGroupPayload = Partial<Omit<CreateGroupPayload, "options">>;

type OptionPayload = {
  name: string;
  priceAdjustment: number;
  isDefault?: boolean;
  isAvailable?: boolean;
  sortOrder?: number;
  ingredientId?: string | null;
};

export const modifierGroupService = {
  async list(menuItemId: string): Promise<ModifierGroup[]> {
    const res = await apiClient.get<{ success: boolean; data: ModifierGroup[] }>(base(menuItemId));
    return res.data.data;
  },

  async create(menuItemId: string, payload: CreateGroupPayload): Promise<ModifierGroup> {
    const res = await apiClient.post<{ success: boolean; data: ModifierGroup }>(base(menuItemId), payload);
    return res.data.data;
  },

  async update(menuItemId: string, groupId: string, payload: UpdateGroupPayload): Promise<ModifierGroup> {
    const res = await apiClient.patch<{ success: boolean; data: ModifierGroup }>(
      `${base(menuItemId)}/${groupId}`, payload,
    );
    return res.data.data;
  },

  async remove(menuItemId: string, groupId: string): Promise<void> {
    await apiClient.delete(`${base(menuItemId)}/${groupId}`);
  },

  async addOption(menuItemId: string, groupId: string, payload: OptionPayload): Promise<ModifierOption> {
    const res = await apiClient.post<{ success: boolean; data: ModifierOption }>(
      `${base(menuItemId)}/${groupId}/options`, payload,
    );
    return res.data.data;
  },

  async updateOption(menuItemId: string, groupId: string, optionId: string, payload: Partial<OptionPayload>): Promise<ModifierOption> {
    const res = await apiClient.patch<{ success: boolean; data: ModifierOption }>(
      `${base(menuItemId)}/${groupId}/options/${optionId}`, payload,
    );
    return res.data.data;
  },

  async removeOption(menuItemId: string, groupId: string, optionId: string): Promise<void> {
    await apiClient.delete(`${base(menuItemId)}/${groupId}/options/${optionId}`);
  },

  async listIngredientLibrary(q?: string): Promise<IngredientLibraryItem[]> {
    const res = await apiClient.get<{ success: boolean; data: { ingredients: IngredientLibraryItem[] } }>(
      "/customer/ingredients",
      { params: q ? { q } : undefined },
    );
    return res.data?.data?.ingredients ?? [];
  },
};
