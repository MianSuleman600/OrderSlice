import apiClient from '@/lib/apiClient';
import {
  DeductionResult,
  InventoryFilters,
  InventoryItem,
  InventoryModifier,
  InventoryMovement,
  MenuAvailabilityEntry,
  Recipe,
} from '../types';
import {
  InventoryItemFormData,
  InventoryItemUpdateFormData,
  MenuItemRecipeSyncFormData,
  InventoryModifierFormData,
  OrderInventoryDeductionFormData,
  RecipeFormData,
  RecipeUpsertFormData,
  StockAdjustmentFormData,
} from '../schemas/inventorySchemas';
import { getInventoryHealthStatus } from '../utils/inventoryCalculations';

const unwrapData = <T>(payload: unknown): T => {
  if (payload && typeof payload === 'object' && 'data' in (payload as Record<string, unknown>)) {
    return (payload as { data: T }).data;
  }
  return payload as T;
};

const toNumber = (value: unknown): number => {
  if (typeof value === 'number') return value;
  const coerced = Number(value);
  return Number.isFinite(coerced) ? coerced : 0;
};

const normalizeInventoryItem = (item: any): InventoryItem => {
  const currentStock = toNumber(item.currentStock);
  const reservedStock = toNumber(item.reservedStock);
  const availableStock =
    item.availableStock != null
      ? toNumber(item.availableStock)
      : Math.max(0, currentStock - reservedStock);

  return {
    id: item.id,
    shopId: item.shopId,
    sku: item.sku,
    name: item.name,
    category: item.category,
    unit: item.unit,
    currentStock,
    reservedStock,
    availableStock,
    reorderPoint: toNumber(item.reorderPoint),
    parLevel: toNumber(item.parLevel),
    costPerUnit: toNumber(item.costPerUnit),
    supplierName: item.supplierName || undefined,
    leadTimeDays: item.leadTimeDays != null ? toNumber(item.leadTimeDays) : undefined,
    notes: item.notes || undefined,
    isActive: Boolean(item.isActive),
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
    lastRestockedAt: item.lastRestockedAt || undefined,
  };
};

const normalizeMovement = (movement: any): InventoryMovement => ({
  id: movement.id,
  shopId: movement.shopId,
  itemId: movement.itemId,
  type: movement.type,
  quantity: toNumber(movement.quantity),
  unitCost: movement.unitCost != null ? toNumber(movement.unitCost) : undefined,
  notes: movement.notes || movement.reason || undefined,
  performedBy: movement.performedBy || undefined,
  referenceId: movement.referenceId || undefined,
  referenceType: movement.referenceType || undefined,
  createdAt: movement.createdAt,
});

const normalizeModifier = (modifier: any): InventoryModifier => ({
  id: modifier.id,
  shopId: modifier.shopId,
  name: modifier.name,
  type: modifier.type,
  inventoryItemId: modifier.inventoryItemId,
  oldInventoryItemId: modifier.oldInventoryItemId,
  newInventoryItemId: modifier.newInventoryItemId,
  quantityDelta: toNumber(modifier.quantityDelta),
  priceAdjustment: modifier.priceAdjustment != null ? toNumber(modifier.priceAdjustment) : undefined,
  isActive: Boolean(modifier.isActive),
  createdAt: modifier.createdAt,
  updatedAt: modifier.updatedAt,
});

const normalizeRecipe = (recipe: any): Recipe => ({
  id: recipe.id,
  shopId: recipe.shopId,
  menuItemId: recipe.menuItemId,
  variantId: recipe.variantId || undefined,
  yieldQuantity: toNumber(recipe.yieldQuantity),
  prepTimeMinutes: recipe.prepTimeMinutes != null ? toNumber(recipe.prepTimeMinutes) : undefined,
  instructions: recipe.instructions || undefined,
  internalNotes: recipe.internalNotes || undefined,
  isActive: Boolean(recipe.isActive),
  createdAt: recipe.createdAt,
  updatedAt: recipe.updatedAt,
  ingredients: Array.isArray(recipe.ingredients)
    ? recipe.ingredients.map((ingredient: any) => ({
        id: ingredient.id,
        recipeId: ingredient.recipeId,
        inventoryItemId: ingredient.inventoryItemId,
        quantity: toNumber(ingredient.quantity),
        unit: ingredient.unit,
        wastageFactor: toNumber(ingredient.wastageFactor),
        isCritical: Boolean(ingredient.isCritical),
        sortOrder: toNumber(ingredient.sortOrder),
      }))
    : [],
});

const normalizeAvailabilityEntry = (entry: any): MenuAvailabilityEntry => ({
  menuItemId: entry.menuItemId,
  variantId: entry.variantId || undefined,
  isAvailable: Boolean(entry.isAvailable),
  reason: entry.reason || entry.message || undefined,
});

const normalizeDeductionResult = (result: any): DeductionResult => ({
  applied: Boolean(result.applied),
  alreadyProcessed: Boolean(result.alreadyProcessed),
  movementCount: toNumber(result.movementCount),
  errors: Array.isArray(result.errors) ? result.errors : [],
});

const mapFiltersToApiParams = (filters?: InventoryFilters) => {
  if (!filters) return {};

  const stockStatus =
    filters.status === 'out'
      ? 'out_of_stock'
      : filters.status === 'low'
      ? 'low_stock'
      : filters.status === 'healthy' || filters.status === 'overstock'
      ? 'in_stock'
      : undefined;

  return {
    ...(filters.search ? { search: filters.search } : {}),
    ...(filters.category && filters.category !== 'all' ? { category: filters.category } : {}),
    ...(filters.includeInactive ? { includeInactive: true } : {}),
    ...(stockStatus ? { stockStatus } : {}),
  };
};

const stripUnsafeStockFields = (data: InventoryItemUpdateFormData): InventoryItemUpdateFormData => {
  const { currentStock: _currentStock, ...safeData } = data;
  return safeData;
};

export interface InventoryItemsPage {
  items: InventoryItem[];
  nextCursor: string | null;
}

export interface InventoryStatsSummary {
  totalItems: number;
  inStock: number;
  lowStock: number;
  outOfStock: number;
  totalStockValue: number;
}

export interface ForecastEntry {
  id: string;
  name: string;
  sku: string;
  currentStock: number;
  reorderPoint: number;
  parLevel: number;
  dailyConsumption: number;
  estimatedDaysRemaining: number | null;
  suggestedReorder: number;
}

export const inventoryService = {
  getInventoryItems: async (
    shopId: string,
    filters?: InventoryFilters,
    cursor?: string,
    limit?: number
  ): Promise<InventoryItemsPage> => {
    const response = await apiClient.get('/inventory/items', {
      params: {
        ...mapFiltersToApiParams(filters),
        ...(cursor ? { cursor } : {}),
        ...(limit ? { limit } : {}),
      },
    });
    const payload = unwrapData<{ items?: unknown[]; nextCursor?: string | null }>(response.data);
    return {
      items: Array.isArray(payload.items) ? payload.items.map(normalizeInventoryItem) : [],
      nextCursor: payload.nextCursor ?? null,
    };
  },

  /** Shop-wide inventory stats from the authoritative backend endpoint (not the
   *  paginated/filtered list), so headline counts are always accurate. */
  getInventoryStats: async (): Promise<InventoryStatsSummary> => {
    const response = await apiClient.get('/inventory/stats');
    const p = unwrapData<Record<string, unknown>>(response.data);
    return {
      totalItems: toNumber(p.totalItems),
      inStock: toNumber(p.inStock),
      lowStock: toNumber(p.lowStock),
      outOfStock: toNumber(p.outOfStock),
      totalStockValue: toNumber(p.totalStockValue),
    };
  },

  /** Consumption-based forecast (avg daily usage from real consumption
   *  movements). estimatedDaysRemaining is null when there's no recent usage. */
  getInventoryForecast: async (): Promise<ForecastEntry[]> => {
    const response = await apiClient.get('/inventory/forecast');
    const rows = unwrapData<unknown[]>(response.data);
    return Array.isArray(rows)
      ? rows.map((r: any) => ({
          id: String(r.id),
          name: String(r.name ?? ''),
          sku: String(r.sku ?? ''),
          currentStock: toNumber(r.currentStock),
          reorderPoint: toNumber(r.reorderPoint),
          parLevel: toNumber(r.parLevel),
          dailyConsumption: toNumber(r.dailyConsumption),
          estimatedDaysRemaining: r.estimatedDaysRemaining == null ? null : toNumber(r.estimatedDaysRemaining),
          suggestedReorder: toNumber(r.suggestedReorder),
        }))
      : [];
  },

  getInventoryMovements: async (shopId: string, itemId?: string): Promise<InventoryMovement[]> => {
    const response = await apiClient.get('/inventory/movements', { params: itemId ? { itemId } : undefined });
    const payload = unwrapData<unknown[]>(response.data);
    return Array.isArray(payload) ? payload.map(normalizeMovement) : [];
  },

  createInventoryItem: async (shopId: string, data: InventoryItemFormData): Promise<InventoryItem> => {
    const response = await apiClient.post('/inventory/items', data);
    return normalizeInventoryItem(unwrapData(response.data));
  },

  updateInventoryItem: async (itemId: string, data: InventoryItemUpdateFormData): Promise<InventoryItem> => {
    const response = await apiClient.patch(`/inventory/items/${itemId}`, stripUnsafeStockFields(data));
    return normalizeInventoryItem(unwrapData(response.data));
  },

  adjustStock: async (itemId: string, data: StockAdjustmentFormData): Promise<InventoryItem> => {
    const response = await apiClient.post(`/inventory/items/${itemId}/adjust`, data);
    return normalizeInventoryItem(unwrapData(response.data));
  },

  getRecipes: async (shopId: string, menuItemId?: string): Promise<Recipe[]> => {
    const response = await apiClient.get('/inventory/recipes', { params: menuItemId ? { menuItemId } : undefined });
    const payload = unwrapData<unknown[]>(response.data);
    return Array.isArray(payload) ? payload.map(normalizeRecipe) : [];
  },

  upsertRecipe: async (shopId: string, data: RecipeFormData): Promise<Recipe> => {
    const response = await apiClient.post('/inventory/recipes/upsert', data);
    return normalizeRecipe(unwrapData(response.data));
  },

  syncMenuItemRecipes: async (
    shopId: string,
    data: MenuItemRecipeSyncFormData
  ): Promise<Recipe[]> => {
    const response = await apiClient.post('/inventory/recipes/sync', {
      ...data,
      shopId,
    });
    const payload = unwrapData<unknown[]>(response.data);
    return Array.isArray(payload) ? payload.map(normalizeRecipe) : [];
  },

  getModifiers: async (shopId: string): Promise<InventoryModifier[]> => {
    const response = await apiClient.get('/inventory/modifiers');
    const payload = unwrapData<unknown[]>(response.data);
    return Array.isArray(payload) ? payload.map(normalizeModifier) : [];
  },

  createModifier: async (shopId: string, data: InventoryModifierFormData): Promise<InventoryModifier> => {
    const response = await apiClient.post('/inventory/modifiers', data);
    return normalizeModifier(unwrapData(response.data));
  },

  getMenuAvailability: async (shopId: string, forceRefresh = false): Promise<MenuAvailabilityEntry[]> => {
    const response = await apiClient.get('/inventory/menu-availability', {
      params: forceRefresh ? { forceRefresh } : undefined,
    });
    const payload = unwrapData<unknown[]>(response.data);
    return Array.isArray(payload) ? payload.map(normalizeAvailabilityEntry) : [];
  },

  deductInventoryForOrder: async (payload: OrderInventoryDeductionFormData): Promise<DeductionResult> => {
    const response = await apiClient.post('/inventory/deduct-order', payload);
    return normalizeDeductionResult(unwrapData(response.data));
  },
};
