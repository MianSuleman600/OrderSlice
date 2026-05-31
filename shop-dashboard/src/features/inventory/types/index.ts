export type InventoryUnit =
  | 'kg'
  | 'g'
  | 'lb'
  | 'oz'
  | 'l'
  | 'ml'
  | 'pcs'
  | 'dozen'
  | 'box'
  | 'bag'
  | 'bottle'
  | 'can'
  | 'sachet'
  | 'roll'
  | 'sheet';

export type InventoryCategory =
  | 'dough_flour'
  | 'dairy'
  | 'protein'
  | 'seafood'
  | 'produce_vegetable'
  | 'produce_fruit'
  | 'sauce_condiment'
  | 'oil_fat'
  | 'spice_herb'
  | 'dry_goods'
  | 'bakery'
  | 'frozen'
  | 'beverage_soft'
  | 'beverage_juice'
  | 'beverage_water'
  | 'beverage_hot'
  | 'packaging'
  | 'disposable'
  | 'cleaning'
  | 'equipment_supply'
  | 'other';

export type InventoryMovementType =
  | 'purchase'
  | 'consumption'
  | 'waste'
  | 'return'
  | 'adjustment'
  | 'transfer_in'
  | 'transfer_out'
  | 'reservation'
  | 'reservation_release';

export type InventoryHealthStatus = 'out' | 'low' | 'healthy' | 'overstock';
export type InventoryTrackingMode = 'manual' | 'linked_item' | 'recipe';
export type RecipeModifierType = 'add' | 'remove' | 'replace';

export interface InventoryItem {
  id: string;
  shopId: string;
  sku: string;
  name: string;
  category: InventoryCategory;
  unit: InventoryUnit;
  currentStock: number;
  reservedStock: number;
  availableStock: number;
  reorderPoint: number;
  parLevel: number;
  costPerUnit: number;
  supplierName?: string;
  leadTimeDays?: number;
  notes?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  lastRestockedAt?: string;
}

export interface InventoryMovement {
  id: string;
  shopId: string;
  itemId: string;
  type: InventoryMovementType;
  quantity: number;
  unitCost?: number;
  notes?: string;
  performedBy?: string;
  referenceId?: string;
  referenceType?: string;
  createdAt: string;
}

export interface InventoryFilters {
  search?: string;
  category?: InventoryCategory | 'all';
  status?: InventoryHealthStatus | 'all';
  includeInactive?: boolean;
}

export interface RecipeIngredient {
  id: string;
  recipeId: string;
  inventoryItemId: string;
  quantity: number;
  unit: InventoryUnit;
  wastageFactor: number;
  isCritical: boolean;
  sortOrder: number;
}

export interface Recipe {
  id: string;
  shopId: string;
  menuItemId: string;
  variantId?: string;
  yieldQuantity: number;
  prepTimeMinutes?: number;
  instructions?: string;
  internalNotes?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  ingredients: RecipeIngredient[];
}

export interface RecipeUpsertInput {
  menuItemId: string;
  variantId?: string;
  yieldQuantity: number;
  prepTimeMinutes?: number;
  instructions?: string;
  internalNotes?: string;
  isActive: boolean;
  ingredients: Array<{
    inventoryItemId: string;
    quantity: number;
    unit: InventoryUnit;
    wastageFactor: number;
    isCritical: boolean;
    sortOrder: number;
  }>;
}

export interface MenuItemRecipeSyncInput {
  menuItemId: string;
  recipes: RecipeUpsertInput[];
}

export interface InventoryModifier {
  id: string;
  shopId: string;
  name: string;
  type: RecipeModifierType;
  inventoryItemId?: string;
  oldInventoryItemId?: string;
  newInventoryItemId?: string;
  quantityDelta: number;
  priceAdjustment?: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface OrderLineModifierInput {
  modifierId: string;
  quantity?: number;
}

export interface OrderInventoryLineInput {
  menuItemId: string;
  variantId?: string;
  quantity: number;
  modifiers?: OrderLineModifierInput[];
}

export interface OrderInventoryDeductionInput {
  shopId: string;
  orderId: string;
  lines?: OrderInventoryLineInput[];
  idempotencyKey: string;
  performedBy?: string;
}

export interface DeductionResult {
  applied: boolean;
  alreadyProcessed: boolean;
  movementCount: number;
  errors: string[];
}

export interface MenuAvailabilityEntry {
  menuItemId: string;
  variantId?: string;
  isAvailable: boolean;
  reason?: string;
}
