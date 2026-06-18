import type { Request, Response } from "express";
import cartService from "./cart.service.js";
import { getCustomerId } from "../helpers.js";
import { addItemSchema, updateItemSchema, itemParamsSchema } from "./cart.schema.js";

export async function getCart(req: Request, res: Response) {
  const cart = await cartService.getCart(getCustomerId(req));
  res.json({ success: true, data: { cart } });
}

export async function addItem(req: Request, res: Response) {
  const { shopId, menuItemId, variantId, quantity, selectedModifiers, notes, dealId, dealSnapshot } =
    addItemSchema.parse(req.body);

  const item = await cartService.addItem(getCustomerId(req), {
    shopId,
    menuItemId,
    quantity,
    ...(variantId         != null && { variantId }),
    ...(selectedModifiers != null && { selectedModifiers }),
    ...(notes             != null && { notes }),
    ...(dealId            != null && { dealId }),
    ...(dealSnapshot      != null && { dealSnapshot }),
  });

  res.status(201).json({ success: true, data: { item } });
}

export async function updateItem(req: Request, res: Response) {
  const { itemId }   = itemParamsSchema.parse(req.params);
  const { quantity } = updateItemSchema.parse(req.body);

  const item = await cartService.updateItem(getCustomerId(req), itemId, quantity);
  res.json({ success: true, data: { item } });
}

export async function removeItem(req: Request, res: Response) {
  const { itemId } = itemParamsSchema.parse(req.params);
  await cartService.removeItem(getCustomerId(req), itemId);
  res.json({ success: true, message: "Item removed from cart" });
}

export async function clearCart(req: Request, res: Response) {
  await cartService.clearCart(getCustomerId(req));
  res.json({ success: true, message: "Cart cleared" });
}
