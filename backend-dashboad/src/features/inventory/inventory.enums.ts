// src/features/inventory/inventory.enums.ts
//
// ⚠ SCHEMA MIGRATION REQUIRED — add these two values to InventoryMovementType
// in prisma/schema.prisma before running this code:
//
//   enum InventoryMovementType {
//     ...existing values...
//     reservation           ← ADD
//     reservation_release   ← ADD
//   }
//
// Then run: npx prisma migrate dev --name add_reservation_movement_types

export enum InventoryCategory {
  dough_flour       = "dough_flour",
  dairy             = "dairy",
  protein           = "protein",
  seafood           = "seafood",
  produce_vegetable = "produce_vegetable",
  produce_fruit     = "produce_fruit",
  sauce_condiment   = "sauce_condiment",
  oil_fat           = "oil_fat",
  spice_herb        = "spice_herb",
  dry_goods         = "dry_goods",
  bakery            = "bakery",
  frozen            = "frozen",
  beverage_soft     = "beverage_soft",
  beverage_juice    = "beverage_juice",
  beverage_water    = "beverage_water",
  beverage_hot      = "beverage_hot",
  packaging         = "packaging",
  disposable        = "disposable",
  cleaning          = "cleaning",
  equipment_supply  = "equipment_supply",
  other             = "other",
}

export enum InventoryUnit {
  kg     = "kg",
  g      = "g",
  lb     = "lb",
  oz     = "oz",
  l      = "l",
  ml     = "ml",
  pcs    = "pcs",
  dozen  = "dozen",
  box    = "box",
  bag    = "bag",
  bottle = "bottle",
  can    = "can",
  sachet = "sachet",
  roll   = "roll",
  sheet  = "sheet",
}

export enum InventoryMovementType {
  // ── Operator-initiated ────────────────────────────────────────────────────
  purchase           = "purchase",           // stock received from supplier
  consumption        = "consumption",        // stock consumed (order fulfilled)
  waste              = "waste",              // spoilage / expired
  adjustment         = "adjustment",         // manual correction (signed delta)
  return             = "return",             // items returned to supplier
  transfer_in        = "transfer_in",        // stock moved in from another location
  transfer_out       = "transfer_out",       // stock moved out to another location
  // ── System-generated (order lifecycle) ───────────────────────────────────
  // ⚠ These two values MUST exist in the Prisma schema enum (see migration note above)
  reservation         = "reservation",         // stock soft-locked on order creation
  reservation_release = "reservation_release", // soft-lock released on order cancellation
}

export enum StockStatus {
  in_stock     = "in_stock",     // currentStock > reorderPoint
  low_stock    = "low_stock",    // 0 < currentStock ≤ reorderPoint
  out_of_stock = "out_of_stock", // currentStock ≤ 0
}