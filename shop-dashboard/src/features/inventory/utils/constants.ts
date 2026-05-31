import {
  InventoryCategory,
  InventoryMovementType,
  InventoryTrackingMode,
  InventoryUnit,
  RecipeModifierType,
} from '../types';

export const INVENTORY_CATEGORY_LABELS: Record<InventoryCategory, string> = {
  dough_flour: 'Dough & Flour',
  dairy: 'Dairy',
  protein: 'Protein',
  seafood: 'Seafood',
  produce_vegetable: 'Vegetables',
  produce_fruit: 'Fruit',
  sauce_condiment: 'Sauce & Condiments',
  oil_fat: 'Oil & Fat',
  spice_herb: 'Spice & Herbs',
  dry_goods: 'Dry Goods',
  bakery: 'Bakery',
  frozen: 'Frozen',
  beverage_soft: 'Soft Drinks',
  beverage_juice: 'Juice',
  beverage_water: 'Water',
  beverage_hot: 'Hot Beverages',
  packaging: 'Packaging',
  disposable: 'Disposable',
  cleaning: 'Cleaning',
  equipment_supply: 'Equipment Supply',
  other: 'Other',
};

export const INVENTORY_UNIT_LABELS: Record<InventoryUnit, string> = {
  kg: 'kg',
  g: 'g',
  lb: 'lb',
  oz: 'oz',
  l: 'L',
  ml: 'ml',
  pcs: 'pcs',
  dozen: 'dozen',
  box: 'box',
  bag: 'bag',
  bottle: 'bottle',
  can: 'can',
  sachet: 'sachet',
  roll: 'roll',
  sheet: 'sheet',
};

export const INVENTORY_MOVEMENT_LABELS: Record<InventoryMovementType, string> = {
  purchase: 'Purchase',
  consumption: 'Consumption',
  waste: 'Waste',
  return: 'Return',
  adjustment: 'Adjustment',
  transfer_in: 'Transfer In',
  transfer_out: 'Transfer Out',
  reservation: 'Reserved for Order',
  reservation_release: 'Reservation Released',
};

export const INVENTORY_TRACKING_MODE_LABELS: Record<InventoryTrackingMode, string> = {
  manual: 'Manual Stock',
  linked_item: 'Linked SKU',
  recipe: 'Recipe (BOM)',
};

export const RECIPE_MODIFIER_TYPE_LABELS: Record<RecipeModifierType, string> = {
  add: 'Add Ingredient',
  remove: 'Remove Ingredient',
  replace: 'Replace Ingredient',
};
