import type { z } from "zod";
import type { Prisma } from "../../../generated/prisma/client.js";
import { prisma } from "../../config/prisma.js";
import { AppError } from "../../utils/AppError.js";
import { parseSelectedModifiers } from "../../features/inventory/inventory.service.js";
import { assertDeliveryRadius } from "../addresses/deliveryAddress.js";
import { CartRepository } from "../cart/cart.repository.js";
import cartService from "../cart/cart.service.js";
import { CustomerOrdersRepository } from "./orders.repository.js";
import type { reorderSchema } from "./orders.schema.js";

export async function reorder(customerId: string, orderId: string, input: z.infer<typeof reorderSchema>) {
  const order = await CustomerOrdersRepository.findOrderById(customerId, orderId);
  if (!order) throw new AppError("Order not found", 404);
  if (!["delivered", "cancelled", "rejected"].includes(order.status)) {
    throw new AppError("Order again is available for past orders.", 409, "REORDER_NOT_READY");
  }

  const shop = await cartService.requireOrderableShop(order.shopId);
  if (input.fulfillment === "delivery") {
    const address = await CustomerOrdersRepository.findAddress(customerId, input.addressId);
    if (!address) throw new AppError("Select one of your saved delivery addresses.", 404, "ADDRESS_NOT_FOUND");
    assertDeliveryRadius(shop.settings, address);
  }

  // Older order snapshots have no deal ID or deal contents. Never turn one
  // into a different standalone item based on its linked menu item ID.
  const dealTitles = new Set((await prisma.deal.findMany({
    where: { shopId: order.shopId, title: { in: order.items.filter(item => !item.variantId).map(item => item.name) } },
    select: { title: true },
  })).map(deal => deal.title));

  const items: Prisma.CartItemCreateWithoutCartInput[] = [];
  const unavailable: string[] = [];
  for (const item of order.items) {
    const modifiers = parseSelectedModifiers(item.selectedModifiers);
    const unsupportedModifiers = (Array.isArray(item.selectedModifiers) && item.selectedModifiers.length !== modifiers.length)
      || modifiers.some(modifier => (modifier.quantity ?? 1) !== 1);
    if (unsupportedModifiers || (!item.variantId && dealTitles.has(item.name)) || item.quantity < 1 || item.quantity > 20) {
      unavailable.push(item.name);
      continue;
    }
    try {
      const line = await cartService.prepareCartItem({
        shopId: order.shopId,
        menuItemId: item.menuItemId,
        quantity: item.quantity,
        ...(item.variantId && { variantId: item.variantId }),
        ...(item.notes && { notes: item.notes }),
      }, modifiers.map(modifier => modifier.modifierId));
      if (!item.variantId && item.name !== line.name) {
        unavailable.push(item.name);
        continue;
      }
      items.push({
        menuItemId: line.menuItemId, variantId: line.variantId, name: line.name,
        sizeName: line.sizeName, unitPrice: line.unitPrice, quantity: line.quantity,
        notes: line.notes?.trim() || null, selectedModifiers: line.selectedModifiers,
      });
    } catch (error) {
      if (!(error instanceof AppError) || error.statusCode >= 500) throw error;
      unavailable.push(item.name);
    }
  }

  if (!items.length) throw new AppError("None of these items can be added again. Check the current restaurant menu.", 409, "REORDER_ITEMS_UNAVAILABLE");
  await CartRepository.createReorderCart(customerId, order.shopId, items);
  return { unavailable };
}
