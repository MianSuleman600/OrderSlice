import { InventoryUnit } from "../features/inventory/inventory.enums.js";

const UNIT_FACTORS: Partial<Record<InventoryUnit, number>> = {
  kg: 1000,
  g: 1,
  lb: 453.59237,
  oz: 28.349523125,
  l: 1000,
  ml: 1,
  dozen: 12,
  pcs: 1,
};

const UNIT_GROUPS: Partial<Record<InventoryUnit, "weight" | "volume" | "count">> = {
  kg: "weight",
  g: "weight",
  lb: "weight",
  oz: "weight",
  l: "volume",
  ml: "volume",
  dozen: "count",
  pcs: "count",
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
