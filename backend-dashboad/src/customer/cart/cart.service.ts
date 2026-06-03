// src/customer/cart/cart.service.ts
//
// Business logic layer — delegates DB access to the repository.

import { CartRepository } from "./cart.repository.js";
import { AppError } from "../../utils/AppError.js";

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
      selectedModifiers?: Array<{ modifierId: string; quantity?: number }>;
      notes?: string;
    }
  ) {
    // Verify shop is active and accepting orders
    const shop = await CartRepository.findShop(data.shopId);
    if (!shop || shop.status !== "active") {
      throw new AppError("Shop not found or inactive", 404);
    }

    // ── Resolve the menu item from the DB (scoped to the shop) ───────────────
    const menuItem = await CartRepository.findMenuItem(data.shopId, data.menuItemId);
    if (!menuItem) {
      throw new AppError("Menu item not found for this shop", 404);
    }
    if (!menuItem.isActive) {
      throw new AppError("Menu item is not available", 409);
    }

    // ── Resolve the variant (if any) and derive server-side name + price ─────
    let name      = menuItem.name;
    let sizeName: string | null = null;
    let unitPrice = Number(menuItem.sellingPrice);

    if (data.variantId) {
      const variant = await CartRepository.findVariant(data.shopId, data.menuItemId, data.variantId);
      if (!variant) {
        throw new AppError("Variant not found for this menu item", 404);
      }
      if (!variant.isAvailable) {
        throw new AppError("Selected variant is not available", 409);
      }
      sizeName  = variant.sizeName;
      name      = `${menuItem.name} (${variant.sizeName})`;
      unitPrice = Number(variant.sellingPrice ?? menuItem.sellingPrice);
    } else if (menuItem.hasVariants) {
      throw new AppError("A variant must be selected for this item", 400);
    }

    // ── Validate selectedModifiers against the shop's active modifiers ────────
    // Modifiers are shop-scoped InventoryModifier rows (tied to recipes); they
    // are not yet exposed via a customer menu API, but we still validate every
    // supplied id belongs to the shop and reject unknown ids. Empty → stored [].
    const requestedModifiers = data.selectedModifiers ?? [];
    if (requestedModifiers.length > 0) {
      const requestedIds = [...new Set(requestedModifiers.map((m) => m.modifierId))];
      const validIds     = new Set(await CartRepository.findActiveModifierIds(data.shopId, requestedIds));
      const unknown      = requestedIds.filter((id) => !validIds.has(id));
      if (unknown.length > 0) {
        throw new AppError(`Unknown modifier(s): ${unknown.join(", ")}`, 400);
      }
    }

    // Check existing cart — if from different shop, clear it
    const existingCart = await CartRepository.findByCustomerSimple(customerId);

    if (existingCart && existingCart.shopId !== data.shopId) {
      await CartRepository.deleteCart(existingCart.id);
    }

    // Upsert cart
    const cart = await CartRepository.upsertCart(customerId, data.shopId);

    // Check if same item+variant already in cart → increment qty
    const existingItem = await CartRepository.findCartItem(
      cart.id,
      data.menuItemId,
      data.variantId ?? null,
    );

    if (existingItem) {
      return CartRepository.updateCartItemQuantity(
        existingItem.id,
        existingItem.quantity + data.quantity,
      );
    }

    // Create new cart item with server-derived name/sizeName/unitPrice
    return CartRepository.createCartItem({
      cartId:            cart.id,
      menuItemId:        data.menuItemId,
      variantId:         data.variantId ?? null,
      name,
      sizeName,
      unitPrice,
      quantity:          data.quantity,
      notes:             data.notes ?? null,
      selectedModifiers: requestedModifiers,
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
