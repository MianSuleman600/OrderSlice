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

  /** Add an item or deal to the customer's cart. Handles shop-switching. */
  async addItem(
    customerId: string,
    data: {
      shopId: string;
      menuItemId: string;
      variantId?: string;
      name: string;
      sizeName?: string;
      unitPrice: number;
      quantity: number;
      notes?: string;
      dealId?: string;
      dealSnapshot?: Array<{ menuItemId: string; name: string; quantity: number; unitPrice: number; variantName?: string }>;
    }
  ) {
    // Verify shop is active and accepting orders
    const shop = await CartRepository.findShop(data.shopId);
    if (!shop || shop.status !== "active") {
      throw new AppError("Shop not found or inactive", 404);
    }

    // Check existing cart — if from different shop, clear it
    const existingCart = await CartRepository.findByCustomerSimple(customerId);

    if (existingCart && existingCart.shopId !== data.shopId) {
      await CartRepository.deleteCart(existingCart.id);
    }

    // Upsert cart
    const cart = await CartRepository.upsertCart(customerId, data.shopId);

    // For deals: check if same deal already in cart, increment qty
    if (data.dealId) {
      const existingDealItem = await CartRepository.findCartItemByDeal(cart.id, data.dealId);
      if (existingDealItem) {
        return CartRepository.updateCartItemQuantity(
          existingDealItem.id,
          existingDealItem.quantity + data.quantity,
        );
      }
    } else {
      // Check if same item+variant already in cart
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
    }

    // Create new cart item
    return CartRepository.createCartItem({
      cartId: cart.id,
      menuItemId: data.menuItemId,
      variantId: data.variantId ?? null,
      dealId: data.dealId ?? null,
      name: data.name,
      sizeName: data.sizeName ?? null,
      unitPrice: data.unitPrice,
      quantity: data.quantity,
      notes: data.notes ?? null,
      dealSnapshot: data.dealSnapshot ?? null,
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
