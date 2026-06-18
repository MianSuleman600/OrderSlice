// src/customer/cart/cart.service.ts
//
// Business logic layer — delegates DB access to the repository.

import { z } from "zod";
import { CartRepository } from "./cart.repository.js";
import { AppError } from "../../utils/AppError.js";

const dealSnapshotSchema = z.array(
  z.object({
    menuItemId:  z.string(),
    name:        z.string().max(200),
    quantity:    z.number().int().min(1).max(20),
    unitPrice:   z.number().min(0),
    variantName: z.string().max(100).optional(),
  }),
).max(20);

class CustomerCartService {
  /** Get the current cart for a customer (or null if no cart). */
  async getCart(customerId: string) {
    return CartRepository.findByCustomer(customerId);
  }

  /** Add an item to the customer's cart. Handles shop-switching.
   *
   * Pricing & naming are ALWAYS derived server-side from the DB (scoped to the
   * shop) — the client never supplies unitPrice/name/sizeName. This prevents
   * price tampering: order totals are later re-derived from the same source.
   */
  async addItem(
    customerId: string,
    data: {
      shopId: string;
      menuItemId: string;
      variantId?: string;
      quantity: number;
      selectedModifiers?: Array<{ groupId: string; optionId: string }>;
      notes?: string;
      dealId?: string;
      dealSnapshot?: Array<{
        menuItemId: string; name: string; quantity: number;
        unitPrice: number; variantName?: string;
      }>;
    }
  ) {
    // ── Deal fast-path: price from DB deal record, skip variant/modifier checks ─
    if (data.dealId) {
      const shop = await CartRepository.findShop(data.shopId);
      if (!shop || shop.status !== "active") throw new AppError("Shop not found or inactive", 404);

      const deal = await CartRepository.findDeal(data.shopId, data.dealId);
      if (!deal) throw new AppError("Deal not found or not available", 404);

      const existingCart = await CartRepository.findByCustomerSimple(customerId);
      if (existingCart && existingCart.shopId !== data.shopId) {
        await CartRepository.deleteCart(existingCart.id);
      }
      const cart = await CartRepository.upsertCart(customerId, data.shopId);

      const existingDealItem = await CartRepository.findCartItemByDeal(cart.id, data.dealId);
      if (existingDealItem) {
        return CartRepository.updateCartItemQuantity(existingDealItem.id, existingDealItem.quantity + data.quantity);
      }

      const validatedSnapshot = data.dealSnapshot
        ? dealSnapshotSchema.parse(data.dealSnapshot)
        : null;

      return CartRepository.createCartItem({
        cartId:            cart.id,
        menuItemId:        data.menuItemId,
        variantId:         null,
        dealId:            data.dealId,
        dealSnapshot:      validatedSnapshot,
        name:              deal.title,
        sizeName:          null,
        unitPrice:         Number(deal.dealPrice),
        quantity:          data.quantity,
        notes:             data.notes ?? null,
        selectedModifiers: [],
      });
    }

    // Verify shop is active
    const shop = await CartRepository.findShop(data.shopId);
    if (!shop || shop.status !== "active") {
      throw new AppError("Shop not found or inactive", 404);
    }

    // ── Resolve menu item (server-side, scoped to shop) ───────────────────────
    const menuItem = await CartRepository.findMenuItem(data.shopId, data.menuItemId);
    if (!menuItem)        throw new AppError("Menu item not found for this shop", 404);
    if (!menuItem.isActive) throw new AppError("Menu item is not available", 409);

    // ── Resolve variant and derive server-side name + base price ──────────────
    let name      = menuItem.name;
    let sizeName: string | null = null;
    let unitPrice = Number(menuItem.sellingPrice);

    if (data.variantId) {
      const variant = await CartRepository.findVariant(data.shopId, data.menuItemId, data.variantId);
      if (!variant)            throw new AppError("Variant not found for this menu item", 404);
      if (!variant.isAvailable) throw new AppError("Selected variant is not available", 409);
      sizeName  = variant.sizeName;
      name      = `${menuItem.name} (${variant.sizeName})`;
      unitPrice = Number(variant.sellingPrice ?? menuItem.sellingPrice);
    } else if (menuItem.hasVariants) {
      throw new AppError("A variant must be selected for this item", 400);
    }

    // ── Validate + price selectedModifiers ────────────────────────────────────
    // Each selection is { groupId, optionId }. We load all active groups for
    // this item, validate every selection, check required groups, and sum up
    // the price adjustments. The full snapshot is stored on the cart item.
    const selections = data.selectedModifiers ?? [];
    type ModifierSnapshot = {
      groupId: string; groupName: string;
      optionId: string; optionName: string; priceAdjustment: number;
    };
    const modifierSnapshot: ModifierSnapshot[] = [];

    const groups = await CartRepository.findMenuItemModifierGroups(data.shopId, data.menuItemId);
    const groupMap = new Map(groups.map((g) => [g.id, g]));

    // Tally how many options were selected per group
    const selectionCountByGroup = new Map<string, number>();
    for (const sel of selections) {
      const group = groupMap.get(sel.groupId);
      if (!group) throw new AppError(`Unknown modifier group: ${sel.groupId}`, 400);

      const option = group.options.find((o) => o.id === sel.optionId);
      if (!option)           throw new AppError(`Option "${sel.optionId}" not found in group "${group.name}"`, 400);
      if (!option.isAvailable) throw new AppError(`Option "${option.name}" is not currently available`, 409);

      selectionCountByGroup.set(sel.groupId, (selectionCountByGroup.get(sel.groupId) ?? 0) + 1);
      unitPrice += Number(option.priceAdjustment);
      modifierSnapshot.push({
        groupId:         group.id,
        groupName:       group.name,
        optionId:        option.id,
        optionName:      option.name,
        priceAdjustment: Number(option.priceAdjustment),
      });
    }

    // Validate min/max select per group and required groups
    for (const [groupId, group] of groupMap) {
      const count = selectionCountByGroup.get(groupId) ?? 0;
      if (group.isRequired && count < group.minSelect) {
        throw new AppError(`"${group.name}" requires at least ${group.minSelect} selection(s)`, 400);
      }
      if (count > group.maxSelect) {
        throw new AppError(`"${group.name}" allows at most ${group.maxSelect} selection(s)`, 400);
      }
    }

    // ── Shop-switch: clear old cart if different shop ─────────────────────────
    const existingCart = await CartRepository.findByCustomerSimple(customerId);
    if (existingCart && existingCart.shopId !== data.shopId) {
      await CartRepository.deleteCart(existingCart.id);
    }

    const cart = await CartRepository.upsertCart(customerId, data.shopId);

    // ── Merge logic: only merge when NO modifiers selected ────────────────────
    // Items with different modifier combinations are distinct line items.
    if (modifierSnapshot.length === 0) {
      const existingItem = await CartRepository.findCartItem(cart.id, data.menuItemId, data.variantId ?? null);
      if (existingItem) {
        return CartRepository.updateCartItemQuantity(existingItem.id, existingItem.quantity + data.quantity);
      }
    }

    return CartRepository.createCartItem({
      cartId:            cart.id,
      menuItemId:        data.menuItemId,
      variantId:         data.variantId ?? null,
      name,
      sizeName,
      unitPrice,
      quantity:          data.quantity,
      notes:             data.notes ?? null,
      selectedModifiers: modifierSnapshot,
    });
  }

  /** Update cart item quantity. */
  async updateItem(customerId: string, itemId: string, quantity: number) {
    const cart = await CartRepository.findByCustomerSimple(customerId);
    if (!cart) throw new AppError("Cart not found", 404);

    const item = await CartRepository.findCartItemById(cart.id, itemId);
    if (!item) throw new AppError("Cart item not found", 404);

    if (quantity <= 0) {
      await CartRepository.deleteCartItem(itemId);
      // If cart is empty, delete the cart
      const remaining = await CartRepository.countCartItems(cart.id);
      if (remaining === 0) {
        await CartRepository.deleteCart(cart.id);
      }
      return null;
    }

    return CartRepository.updateCartItemQuantity(itemId, quantity);
  }

  /** Remove a single item from cart. */
  async removeItem(customerId: string, itemId: string) {
    const cart = await CartRepository.findByCustomerSimple(customerId);
    if (!cart) throw new AppError("Cart not found", 404);

    const result = await CartRepository.deleteCartItemsByShop(cart.id, itemId);
    if (result.count === 0) throw new AppError("Cart item not found", 404);

    // Clean up empty cart
    const remaining = await CartRepository.countCartItems(cart.id);
    if (remaining === 0) {
      await CartRepository.deleteCart(cart.id);
    }

    return true;
  }

  /** Clear entire cart. */
  async clearCart(customerId: string) {
    const cart = await CartRepository.findByCustomerSimple(customerId);
    if (!cart) return true;
    await CartRepository.deleteCart(cart.id);
    return true;
  }
}

export default new CustomerCartService();
