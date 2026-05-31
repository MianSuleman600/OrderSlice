import { InventoryUnit } from '../types';

const MASS_TO_G: Record<InventoryUnit, number> = {
  kg: 1000,
  g: 1,
  lb: 453.592,
  oz: 28.3495,
  l: 0,
  ml: 0,
  pcs: 0,
  dozen: 0,
  box: 0,
  bag: 0,
  bottle: 0,
  can: 0,
  sachet: 0,
  roll: 0,
  sheet: 0,
};

const VOLUME_TO_ML: Record<InventoryUnit, number> = {
  l: 1000,
  ml: 1,
  kg: 0,
  g: 0,
  lb: 0,
  oz: 0,
  pcs: 0,
  dozen: 0,
  box: 0,
  bag: 0,
  bottle: 0,
  can: 0,
  sachet: 0,
  roll: 0,
  sheet: 0,
};

const isMass = (unit: InventoryUnit) => MASS_TO_G[unit] > 0;
const isVolume = (unit: InventoryUnit) => VOLUME_TO_ML[unit] > 0;

export const canConvertUnit = (from: InventoryUnit, to: InventoryUnit): boolean => {
  if (from === to) return true;
  if (isMass(from) && isMass(to)) return true;
  if (isVolume(from) && isVolume(to)) return true;
  return false;
};

export const convertUnitQuantity = (
  quantity: number,
  from: InventoryUnit,
  to: InventoryUnit
): number => {
  if (from === to) return quantity;

  if (isMass(from) && isMass(to)) {
    const inG = quantity * MASS_TO_G[from];
    return inG / MASS_TO_G[to];
  }

  if (isVolume(from) && isVolume(to)) {
    const inMl = quantity * VOLUME_TO_ML[from];
    return inMl / VOLUME_TO_ML[to];
  }

  throw new Error(`Incompatible units: ${from} -> ${to}`);
};
