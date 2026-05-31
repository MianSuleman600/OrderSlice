import { getPlatformAdminState } from "../admin/shared/admin.store.js";

const roundCurrency = (value: number): number => Number(value.toFixed(2));

export type CommissionBreakdown = {
  basePrice: number;
  commissionAmount: number;
  customerPrice: number;
};

export const getCommissionAmount = async (): Promise<number> => {
  const state = await getPlatformAdminState();
  return roundCurrency(state.commissionAmount);
};

export const buildCommissionBreakdown = async (
  basePrice: number,
  commissionAmount?: number,
): Promise<CommissionBreakdown> => {
  const effectiveCommission = commissionAmount ?? await getCommissionAmount();
  return {
    basePrice: roundCurrency(basePrice),
    commissionAmount: roundCurrency(effectiveCommission),
    customerPrice: roundCurrency(basePrice + effectiveCommission),
  };
};

export const calculateCommissionTotal = (
  quantity: number,
  unitCommissionAmount: number,
): number => roundCurrency(quantity * unitCommissionAmount);

export const calculateBaseSubtotal = (
  quantity: number,
  baseUnitPrice: number,
): number => roundCurrency(quantity * baseUnitPrice);
