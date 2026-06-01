const roundCurrency = (value: number): number => Number(value.toFixed(2));

export const calculateBaseSubtotal = (
  quantity: number,
  baseUnitPrice: number,
): number => roundCurrency(quantity * baseUnitPrice);
