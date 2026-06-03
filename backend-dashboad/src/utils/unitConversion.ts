import { InventoryUnit } from "../features/inventory/inventory.enums.js";

const UNIT_FACTORS: Record<InventoryUnit, number> = {
  kg: 1000,
  g: 1,
  lb: 453.59237,
  oz: 28.349523125,
  l: 1000,
  ml: 1,
  dozen: 12,
  pcs: 1,
  // Discrete/packaging units: each is its own base unit (factor 1). They only
  // convert to themselves — a "box" cannot be expressed in "bags".
  box: 1,
  bag: 1,
  bottle: 1,
  can: 1,
  sachet: 1,
  roll: 1,
  sheet: 1,
};

// Each discrete unit lives in its own group so it never cross-converts.
const UNIT_GROUPS: Record<InventoryUnit, string> = {
  kg: "weight",
  g: "weight",
  lb: "weight",
  oz: "weight",
  l: "volume",
  ml: "volume",
  dozen: "count",
  pcs: "count",
  box: "box",
  bag: "bag",
  bottle: "bottle",
  can: "can",
  sachet: "sachet",
  roll: "roll",
  sheet: "sheet",
};

export function canConvertUnit(from: InventoryUnit, to: InventoryUnit): boolean {
  if (from === to) return true;

  const fromGroup = UNIT_GROUPS[from];
  const toGroup = UNIT_GROUPS[to];
  if (!fromGroup || !toGroup) return false;

  return fromGroup === toGroup;
}

export function convertUnitQuantity(
  quantity: number,
  from: InventoryUnit,
  to: InventoryUnit,
): number {
  if (from === to) return quantity;
  if (!canConvertUnit(from, to)) {
    throw new Error(`Cannot convert unit from "${from}" to "${to}"`);
  }

  const fromFactor = UNIT_FACTORS[from];
  const toFactor = UNIT_FACTORS[to];
  if (!fromFactor || !toFactor) {
    throw new Error(`Missing conversion factor for "${from}" or "${to}"`);
  }

  return (quantity * fromFactor) / toFactor;
}
