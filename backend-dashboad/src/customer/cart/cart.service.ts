// src/customer/cart/cart.service.ts
//
// Business logic layer — delegates DB access to the repository.

import { z } from "zod";
import { canAcceptHybridOrders } from "../../features/billing/billing.service.js";
import { CartRepository } from "./cart.repository.js";
import { AppError } from "../../utils/AppError.js";
import { isShopOpenNow } from "../../utils/time.utils.js";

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
  async addItem(customerId: string, data: Parameters<CustomerCartService["prepareCartItem"]>[0]) {
    await this.requireOrderableShop(data.shopId);
    const prepared = await this.prepareCartItem(data);
    return CartRepository.saveCartItem(customerId, data.shopId, prepared);
  }

  async requireOrderableShop(shopId: string) {
    const shop = await CartRepository.findShop(shopId);
    if (!shop || shop.status !== "active") {
      throw new AppError("Shop not found or inactive", 404);
    }
    const settings = shop.settings;
    if (!shop.isAcceptingOrders) {
      throw new AppError("This shop is not currently accepting orders", 409, "SHOP_NOT_ACCEPTING");
    }
    if (!settings?.allowPreOrders && !isShopOpenNow(settings?.openingMinutes, settings?.closingMinutes, settings?.timezone)) {
      throw new AppError("This restaurant is currently closed.", 409, "SHOP_CLOSED");
    }
    if (!await canAcceptHybridOrders(shopId)) {
      throw new AppError("This restaurant is not accepting online orders right now", 409, "SHOP_BILLING_INACTIVE");
    }
    return shop;
  }

  async prepareCartItem(data: {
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
    }, savedOptionIds?: string[]) {
    // ── Deal fast-path: price from DB deal record, skip variant/modifier checks ─
    if (data.dealId) {
      const deal = await CartRepository.findDeal(data.shopId, data.dealId);
      if (!deal) throw new AppError("Deal not found or not available", 404);

      const validatedSnapshot = data.dealSnapshot
        ? dealSnapshotSchema.parse(data.dealSnapshot)
        : null;

      return {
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
      };
    }

    // ── Resolve menu item (server-side, scoped to shop) ───────────────────────
    const menuItem = await CartRepository.findMenuItem(data.shopId, data.menuItemId);
    if (!menuItem)        throw new AppError("Menu item not found for this shop", 404);
    if (!menuItem.isActive || menuItem.deletedAt) throw new AppError("Menu item is not available", 409, "ITEM_UNAVAILABLE");

    // ── Resolve variant and derive server-side name + base price ──────────────
    let name      = menuItem.name;
    let sizeName: string | null = null;
    let unitPrice = Number(menuItem.sellingPrice);

    if (data.variantId) {
      const variant = await CartRepository.findVariant(data.shopId, data.menuItemId, data.variantId);
      if (!variant)            throw new AppError("Variant not found for this menu item", 404);
      if (!variant.isAvailable) throw new AppError("Selected variant is not available", 409, "VARIANT_UNAVAILABLE");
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
    type ModifierSnapshot = {
      groupId: string; groupName: string;
      optionId: string; optionName: string; priceAdjustment: number;
    };
    const modifierSnapshot: ModifierSnapshot[] = [];

    const groups = await CartRepository.findMenuItemModifierGroups(data.shopId, data.menuItemId);
    const groupMap = new Map(groups.map((g) => [g.id, g]));
    const selections = savedOptionIds ? savedOptionIds.map(optionId => {
      const group = groups.find(candidate => candidate.options.some(option => option.id === optionId));
      if (!group) throw new AppError("A previously selected option is unavailable", 409);
      return { optionId, groupId: group.id };
    }) : data.selectedModifiers ?? [];

    // Tally how many options were selected per group
    const selectionCountByGroup = new Map<string, number>();
    const selectedOptions = new Set<string>();
    for (const sel of selections) {
      const group = groupMap.get(sel.groupId);
      if (!group) throw new AppError(`Unknown modifier group: ${sel.groupId}`, 400);

      const option = group.options.find((o) => o.id === sel.optionId);
      if (!option)           throw new AppError(`Option "${sel.optionId}" not found in group "${group.name}"`, 400);
      if (!option.isAvailable) throw new AppError(`Option "${option.name}" is not currently available`, 409);
      if (selectedOptions.has(option.id)) throw new AppError("Duplicate modifier option", 400);
      selectedOptions.add(option.id);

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
      const minimum = group.isRequired ? Math.max(1, group.minSelect) : group.minSelect;
      if ((group.isRequired || count > 0) && count < minimum) {
        throw new AppError(`"${group.name}" requires at least ${minimum} selection(s)`, 400);
      }
      if (count > group.maxSelect) {
        throw new AppError(`"${group.name}" allows at most ${group.maxSelect} selection(s)`, 400);
      }
    }

    return {
      menuItemId:        data.menuItemId,
      variantId:         data.variantId ?? null,
      name,
      sizeName,
      unitPrice,
      quantity:          data.quantity,
      notes:             data.notes ?? null,
      selectedModifiers: modifierSnapshot,
    };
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
