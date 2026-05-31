import { MenuItem } from '@/src/features/menu/types';
import { OrderInventoryLineInput } from '@/src/features/inventory/types';
import { Order } from '../schemas/orderSchemas';

interface UnresolvedOrderItem {
  orderItemId: string;
  name: string;
  reason: string;
}

export interface OrderInventoryMappingResult {
  lines: OrderInventoryLineInput[];
  unresolved: UnresolvedOrderItem[];
}

const normalizeText = (value: string) =>
  value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, '')
    .replace(/\s+/g, ' ');

const hashString = (input: string): string => {
  let hash = 5381;
  for (let index = 0; index < input.length; index += 1) {
    hash = (hash * 33) ^ input.charCodeAt(index);
  }
  return (hash >>> 0).toString(36);
};

const resolveMenuItem = (itemName: string, menuItems: MenuItem[]): MenuItem | null => {
  const normalizedName = normalizeText(itemName);
  const exact = menuItems.find((item) => normalizeText(item.name) === normalizedName);
  if (exact) return exact;

  const contains = menuItems
    .filter((item) => normalizedName.includes(normalizeText(item.name)))
    .sort((a, b) => b.name.length - a.name.length);

  return contains[0] ?? null;
};

const resolveVariantId = (
  itemName: string,
  variation: string | undefined,
  menuItem: MenuItem
): string | undefined => {
  if (!menuItem.hasVariants || !menuItem.variants?.length) return undefined;

  const variantNames = menuItem.variants.map((variant) => variant.sizeName);
  const normalizedVariation = variation ? normalizeText(variation) : '';
  const normalizedName = normalizeText(itemName);

  const fromVariation = variantNames.find(
    (variantName) => normalizeText(variantName) === normalizedVariation
  );
  if (fromVariation) return fromVariation;

  const fromName = variantNames.find((variantName) => normalizedName.includes(normalizeText(variantName)));
  if (fromName) return fromName;

  return undefined;
};

export const generateOrderDeductionIdempotencyKey = (order: Order): string => {
  const signature = [
    order.id,
    order.date,
    order.time,
    order.amount,
    order.items
      .map((item) => `${item.id}:${item.name}:${item.quantity}:${item.variation || ''}`)
      .join('|'),
  ].join('::');

  return `inventory-${order.id}-${hashString(signature)}`;
};

export const buildOrderInventoryLines = (
  order: Order,
  menuItems: MenuItem[]
): OrderInventoryMappingResult => {
  const lines: OrderInventoryLineInput[] = [];
  const unresolved: UnresolvedOrderItem[] = [];

  for (const item of order.items) {
    const resolvedMenuItem =
      (item.menuItemId && menuItems.find((menuItem) => menuItem.id === item.menuItemId)) ||
      resolveMenuItem(item.name, menuItems);

    if (!resolvedMenuItem) {
      unresolved.push({
        orderItemId: item.id,
        name: item.name,
        reason: 'No matching menu item found',
      });
      continue;
    }

    const variantId =
      item.variantKey || resolveVariantId(item.name, item.variation, resolvedMenuItem);

    lines.push({
      menuItemId: resolvedMenuItem.id,
      variantId,
      quantity: item.quantity,
    });
  }

  return { lines, unresolved };
};


