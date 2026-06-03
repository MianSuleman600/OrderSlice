// src/customer/orders/orders.service.ts
//
// Business logic layer — delegates DB access to the repository.
// Enforces shop settings (service window, payment methods, geofence, etc.)

import { Prisma } from "../../../generated/prisma/client.js";
import { CustomerOrdersRepository } from "./orders.repository.js";
import { AppError } from "../../utils/AppError.js";
import { broadcastShopEvent } from "../../core/realtime/shopBroadcast.js";
import { emitNewOrder } from "../../core/realtime/orderEmitter.js";
import { isShopOpenNow } from "../../utils/time.utils.js";
import { isWithinServiceRadius } from "../../utils/geo.utils.js";
import { prisma } from "../../config/prisma.js";
import paymentService from "../../features/payments/payment.service.js";
import groupOrderService from "./group.service.js";
import tablesService from "../../features/tables/tables.service.js";
import { LoyaltyService } from "../../features/shop/loyalty.service.js";
import { QuotaService } from "../../services/quota.service.js";
import {
  reserveOrderInventoryInTx,
  releaseReservedInventoryInTx,
  parseSelectedModifiers,
} from "../../features/inventory/inventory.service.js";

// ── Helper: normalize JSON payment methods ───────────────────────────────────

function normalizePaymentMethods(value: unknown): string[] {
  if (!Array.isArray(value)) return ["cash"];
  const allGateways = ["jazzcash", "easypaisa"];
  const result: string[] = [];

  for (const method of value) {
    if (typeof method !== "string") continue;
    if (method === "cash") { result.push("cash"); }

    else if (method === "online") { result.push(...allGateways); }
    else if (allGateways.includes(method)) { result.push(method); }
  }

  return result.length > 0 ? [...new Set(result)] : ["cash"];
}

class CustomerOrderService {
  /** Place an order from the customer's cart. */
  async placeOrder(
    customerId: string,
    data: {
      actorUserId: string;
      addressId?: string;
      orderType: "delivery" | "takeaway" | "dine_in" | "online";
      paymentType?: string;
      tableNumber?: string;
      notes?: string;
      returnUrl?: string;
      idempotencyKey?: string;
      customerMobile?: string;
      redeemPoints?: number;
    }
  ) {
    // ── Idempotency check (fast-path) ─────────────────────────────────────
    // This is a best-effort pre-check; the authoritative guard is the DB unique
    // constraint on idempotencyKey, enforced inside the transaction below (P2002).
    if (data.idempotencyKey) {
      const existing = await prisma.order.findUnique({
        where: { idempotencyKey: data.idempotencyKey },
      });
      if (existing) {
        return { order: existing, payment: null };
      }
    }

    // 1. Get the cart with items + full settings
    const cart = await CustomerOrdersRepository.findCartWithItems(customerId);

    if (!cart || cart.items.length === 0) {
      throw new AppError("Cart is empty - add items before placing an order", 400);
    }

    if (!cart.shop.isAcceptingOrders) {
      throw new AppError("This shop is not currently accepting orders", 400);
    }

    const settings = cart.shop.settings;

    // ── Enforce: Service Window (timezone-aware) ─────────────────────────────
    // When allowPreOrders is enabled, skip the closed-hours check so customers
    // can place orders even when the shop is currently closed.
    const allowPreOrders = settings?.allowPreOrders ?? false;

    if (settings && !allowPreOrders) {
      const shopOpen = isShopOpenNow(
        settings.openingMinutes,
        settings.closingMinutes,
        settings.timezone,
      );
      if (!shopOpen) {
        const openStr = settings.openingMinutes != null
          ? `${Math.floor(settings.openingMinutes / 60).toString().padStart(2, "0")}:${(settings.openingMinutes % 60).toString().padStart(2, "0")}`
          : null;
        const closeStr = settings.closingMinutes != null
          ? `${Math.floor(settings.closingMinutes / 60).toString().padStart(2, "0")}:${(settings.closingMinutes % 60).toString().padStart(2, "0")}`
          : null;
        const hoursStr = openStr && closeStr ? ` (${openStr}–${closeStr} ${settings.timezone ?? "local"})` : "";
        throw new AppError(
          `Shop is currently closed. Please order during business hours${hoursStr}.`,
          503,
          "SHOP_CLOSED",
        );
      }
    }

    // ── Enforce: Payment Method ──────────────────────────────────────────────
    if (settings && data.paymentType) {
      const allowed = normalizePaymentMethods(settings.enabledPaymentMethods);
      if (!allowed.includes(data.paymentType)) {
        throw new AppError(
          `Payment method "${data.paymentType}" is not accepted. Allowed: ${allowed.join(", ")}`,
          400,
          "PAYMENT_METHOD_NOT_ALLOWED",
        );
      }
    }

    // ── Enforce: Max Concurrent Orders ───────────────────────────────────────
    if (settings && settings.maxConcurrentOrders > 0) {
      const activeCount = await prisma.order.count({
        where: {
          shopId: cart.shopId,
          status: { in: ["new", "accepted", "preparing", "ready"] },
        },
      });

      if (activeCount >= settings.maxConcurrentOrders) {
        throw new AppError(
          `Shop has reached its maximum capacity. Please try again shortly.`,
          503,
          "MAX_CONCURRENT_ORDERS",
        );
      }
    }

    // 2. Build order items from cart items — RE-DERIVE pricing from the DB.
    //
    // CartItem.unitPrice is a UI snapshot and must NOT be trusted for billing:
    // the menu price may have changed, and (pre-fix) it was attacker-controlled.
    // We look the menu item / variant back up scoped to the cart's shop and use
    // the live sellingPrice as the authoritative unit price.
    const menuItemIds = [...new Set(cart.items.map((ci) => ci.menuItemId))];
    const variantIds  = [
      ...new Set(cart.items.flatMap((ci) => (ci.variantId ? [ci.variantId] : []))),
    ];

    const [menuItems, variants] = await Promise.all([
      CustomerOrdersRepository.findMenuItemsInTx(prisma, cart.shopId, menuItemIds),
      CustomerOrdersRepository.findVariantsInTx(prisma, cart.shopId, variantIds),
    ]);
    const menuItemById = new Map(menuItems.map((m) => [m.id, m]));
    const variantById  = new Map(variants.map((v) => [v.id, v]));

    const orderItemsWithCommission = cart.items.map((ci) => {
      const menuItem = menuItemById.get(ci.menuItemId);
      if (!menuItem)          throw new AppError(`Menu item not found: ${ci.menuItemId}`, 404);
      if (!menuItem.isActive) throw new AppError(`Menu item unavailable: ${menuItem.name}`, 409);

      let sizeName:  string | null = null;
      let unitPrice: number        = Number(menuItem.sellingPrice);

      if (ci.variantId) {
        const variant = variantById.get(ci.variantId);
        if (!variant || variant.menuItemId !== ci.menuItemId) {
          throw new AppError(`Variant not found: ${ci.variantId}`, 404);
        }
        if (!variant.isAvailable) {
          throw new AppError(`Variant unavailable: ${variant.sizeName}`, 409);
        }
        sizeName  = variant.sizeName;
        unitPrice = Number(variant.sellingPrice ?? menuItem.sellingPrice);
      } else if (menuItem.hasVariants) {
        throw new AppError(`Variant required for: ${menuItem.name}`, 400);
      }

      if (unitPrice < 0) {
        throw new AppError(`Invalid negative price for item: ${menuItem.name}`, 422);
      }

      const name     = ci.variantId && sizeName ? `${menuItem.name} (${sizeName})` : menuItem.name;
      const subtotal = new Prisma.Decimal(unitPrice).mul(ci.quantity).toDecimalPlaces(2).toNumber();

      return {
        menuItemId: ci.menuItemId,
        variantId: ci.variantId,
        name,
        sizeName,
        baseUnitPrice: unitPrice,
        unitPrice,
        quantity: ci.quantity,
        subtotal,
        notes: ci.notes,
        // Customer-selected recipe modifiers captured at checkout, so inventory
        // reserve/consume can account for modifier-driven ingredient deltas.
        selectedModifiers: parseSelectedModifiers(ci.selectedModifiers),
      };
    });

    // Calculate subtotal (Decimal accumulation to avoid float drift)
    const subtotal = orderItemsWithCommission
      .reduce((acc, item) => acc.add(new Prisma.Decimal(item.subtotal)), new Prisma.Decimal(0))
      .toDecimalPlaces(2)
      .toNumber();

    // ── Enforce: Minimum Order Amount ─────────────────────────────────────────
    const minOrder = Number(settings?.minOrderAmount ?? 0);
    if (subtotal < minOrder) {
      throw new AppError(
        `Minimum order amount is Rs. ${minOrder}. Your cart total is Rs. ${subtotal}.`,
        400,
        "MIN_ORDER_AMOUNT",
      );
    }

    // ── Calculate Delivery Fee ───────────────────────────────────────────────
    let deliveryFee = 0;
    if (settings && (data.orderType === "delivery" || data.orderType === "online")) {
      const fee = settings.deliveryFee ?? 50;
      const freeMin = settings.freeDeliveryMin ?? 0;
      if (freeMin > 0 && subtotal >= freeMin) {
        deliveryFee = 0;
      } else {
        deliveryFee = fee;
      }
    }

    // ── Calculate Tax ────────────────────────────────────────────────────────
    const taxRate = settings?.taxRate ?? 0;
    const taxAmount = Math.round(subtotal * taxRate * 100) / 100;

    // ── Platform Fee ─────────────────────────────────────────────────────────
    const platformFee = 0;

    // ── Total ────────────────────────────────────────────────────────────────
    const preDiscountTotal = Math.round((subtotal + deliveryFee + taxAmount + platformFee) * 100) / 100;

    // ── Loyalty redemption (optional) ─────────────────────────────────────────
    // Preview caps the points used to what the order can absorb; the actual
    // guarded decrement happens inside the order-creation transaction below.
    let loyaltyDiscount = 0;
    let loyaltyRedeem: { effectivePoints: number; discount: number; accountId: string } | null = null;
    if (data.redeemPoints && data.redeemPoints > 0) {
      loyaltyRedeem = await LoyaltyService.previewRedemption(
        cart.shopId,
        customerId,
        data.redeemPoints,
        preDiscountTotal,
      );
      if (loyaltyRedeem) loyaltyDiscount = loyaltyRedeem.discount;
    }

    const totalAmount = Math.round((preDiscountTotal - loyaltyDiscount) * 100) / 100;

    // 3. If delivery, validate address + geofence
    if (data.orderType === "delivery" && data.addressId) {
      const address = await CustomerOrdersRepository.findAddress(customerId, data.addressId);
      if (!address) throw new AppError("Delivery address not found", 404);

      // ── Enforce: Delivery Geofence ───────────────────────────────────────
      if (settings) {
        const inRange = isWithinServiceRadius(
          settings.latitude,
          settings.longitude,
          address.latitude,
          address.longitude,
          settings.serviceRadiusKm,
        );

        if (!inRange) {
          throw new AppError(
            `Delivery address is outside the shop's service area (${settings.serviceRadiusKm} km radius).`,
            400,
            "OUTSIDE_SERVICE_AREA",
          );
        }
      }
    }

    // 4. Subscription gate — shop must be active + within its monthly order limit
    //    (expired/cancelled → blocked; past_due → grace, allowed).
    await QuotaService.assertOrderAllowed(cart.shopId);

    // 5. Create order + items + notification in one transaction.
    //    Idempotency is enforced authoritatively by the DB unique constraint on
    //    idempotencyKey: if two concurrent requests race past the fast-path check
    //    above, the second insert raises Prisma P2002. We catch it and return the
    //    already-created order instead of surfacing a raw DB error.
    let order: Awaited<ReturnType<typeof CustomerOrdersRepository.createOrderInTx>>;
    try {
      order = await CustomerOrdersRepository.transaction(async (tx) => {
      const newOrder = await CustomerOrdersRepository.createOrderInTx(tx, {
        shop:       { connect: { id: cart.shopId } },
        customer:   { connect: { id: customerId } },
        ...(data.orderType === "delivery" && data.addressId
          ? { address: { connect: { id: data.addressId } } }
          : {}),
        status: "new",
        orderType: data.orderType,
        totalAmount,
        taxAmount,
        deliveryFee,
        platformFee,
        ...(data.idempotencyKey != null ? { idempotencyKey: data.idempotencyKey } : {}),
        paymentType: (data.paymentType ?? null) as any,
        tableNumber: data.tableNumber ?? null,
        notes: data.notes ?? null,
      });

      // ── Loyalty redemption — guarded decrement + ledger (atomic) ──────────
      if (loyaltyRedeem && loyaltyDiscount > 0) {
        await LoyaltyService.redeemInTx(tx, {
          accountId:     loyaltyRedeem.accountId,
          points:        loyaltyRedeem.effectivePoints,
          orderId:       newOrder.id,
          discountValue: loyaltyDiscount,
        });
      }

      // ── Occupy table for dine-in orders ──────────────────────────────────
      if (data.orderType === "dine_in" && data.tableNumber) {
        const tableId = await tablesService.occupyTableInTx(tx, cart.shopId, data.tableNumber);
        await tx.order.update({
          where: { id: newOrder.id },
          data:  { tableId },
        });
        (newOrder as any).tableId = tableId;
      }

      // Snapshot cart items into order items (incl. selectedModifiers JSON)
      await CustomerOrdersRepository.createOrderItemsInTx(
        tx,
        orderItemsWithCommission.map((item) => ({
          ...item,
          orderId: newOrder.id,
        })),
      );

      // ── Reserve inventory (soft guarantee, non-fatal) ─────────────────────
      //
      // Mirrors the dashboard createOrder pattern: reservation is a soft lock on
      // stock and a low-stock result is logged as a warning rather than failing
      // the order. The hard deduction happens later at the "preparing" status.
      // actorUserId is the customer's User.id so InventoryMovement.createdById is
      // always a valid User FK.
      const reservation = await reserveOrderInventoryInTx(tx, {
        shopId:      cart.shopId,
        orderId:     newOrder.id,
        actorUserId: data.actorUserId,
        orderItems:  orderItemsWithCommission.map((item) => ({
          menuItemId: item.menuItemId,
          variantId:  item.variantId,
          quantity:   item.quantity,
          modifiers:  item.selectedModifiers,
        })),
      });

      if (!reservation.reserved && reservation.errors.length > 0) {
        console.warn(
          `[CustomerOrders] Partial inventory reservation for order ${newOrder.id}:`,
          reservation.errors,
        );
      }

      // ── Track monthly order count on the shop's subscription ──────────────
      await tx.subscription.upsert({
        where:  { shopId: cart.shopId },
        update: { orderCount: { increment: 1 } },
        create: { shopId: cart.shopId, planId: "monthly", status: "active", orderCount: 1 },
      });

      // ── Auto-accept logic ──────────────────────────────────────────────
      if (settings?.autoAcceptOrders) {
        const oneHourAgo = new Date(Date.now() - 3_600_000);
        const recentOrderCount = await tx.order.count({
          where: {
            shopId:    cart.shopId,
            createdAt: { gte: oneHourAgo },
            status:    { not: "cancelled" },
          },
        });

        if (recentOrderCount < (settings.autoAcceptThresholdPerHour ?? 50)) {
          await tx.order.update({
            where: { id: newOrder.id },
            data:  { status: "accepted" },
          });
          newOrder.status = "accepted";
        }
      }

      const statusLabel = newOrder.status === "accepted"
        ? "Auto-Accepted"
        : "New Order Received";

      await tx.notification.create({
        data: {
          shopId:        cart.shopId,
          title:         statusLabel,
          message:       `Order #${newOrder.id.slice(-6).toUpperCase()} - Rs. ${totalAmount}`,
          type:          "info",
          referenceId:   newOrder.id,
          referenceType: "order",
        },
      });

      // Clear the cart after order
      await CustomerOrdersRepository.deleteCartInTx(tx, cart.id);

      return newOrder;
      });
    } catch (err) {
      // P2002 = unique constraint violation. The only unique constraint we can
      // race on here is idempotencyKey → return the existing order.
      if (
        data.idempotencyKey &&
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === "P2002"
      ) {
        const existing = await prisma.order.findUnique({
          where: { idempotencyKey: data.idempotencyKey },
        });
        if (existing) {
          return { order: existing, payment: null };
        }
      }
      throw err;
    }

    // Link to active group order if exists
    const linkedOrder = await groupOrderService.linkOrderToActiveGroup(customerId, order.id);
    if (linkedOrder?.groupOrderId) {
      await groupOrderService.recalculateGroupTotal(linkedOrder.groupOrderId);
    }

    await broadcastShopEvent(cart.shopId, "order:created", {
      orderId: order.id,
      orderType: order.orderType,
      totalAmount: Number(order.totalAmount),
      status: order.status,
    });

    // Notify clients of table status change for dine-in orders
    if ((order as any).tableId) {
      await broadcastShopEvent(cart.shopId, "table:status_changed", {
        tableId:     (order as any).tableId,
        tableNumber: order.tableNumber,
        status:      "occupied",
      });
    }

    try {
      emitNewOrder(cart.shopId, order);
    } catch { /* non-fatal */ }

    // Notify customer about order status
    if (order.status === "accepted") {
      try {
        const { default: customerNotificationsService } = await import(
          "../notifications/notifications.service.js"
        );
        customerNotificationsService.sendOrderStatusToCustomer(
          cart.shopId,
          customerId,
          order.id,
          "accepted",
          `Your order #${order.id.slice(-6).toUpperCase()} has been placed and auto-accepted!`,
        );
      } catch { /* non-fatal */ }
    }

    // If online payment gateway selected, initiate payment
    const onlineGateways: Array<"jazzcash" | "easypaisa"> = ["jazzcash", "easypaisa"];
    let paymentInfo = null;
    if (data.paymentType && onlineGateways.includes(data.paymentType as any)) {
      try {
        // Look up customer email from their user record
        const customerRecord = await prisma.customer.findUnique({
          where: { id: customerId },
          include: { profile: { include: { user: { select: { email: true } } } } },
        });

        paymentInfo = await paymentService.processOrderPayment({
          shopId: cart.shopId,
          orderId: order.id,
          customerId,
          amount: Number(totalAmount),
          provider: data.paymentType as "jazzcash" | "easypaisa",
          returnUrl: data.returnUrl ?? `${process.env.FRONTEND_URL ?? "http://localhost:3003"}/orders/${order.id}`,
          customerMobile: data.customerMobile,
          customerEmail: customerRecord?.profile?.user?.email ?? undefined,
        });
        // txnRef is already appended to the returnUrl by payment service
      } catch {
        // Payment initiation failed but order was created — customer can retry
      }
    }

    return { order, payment: paymentInfo };
  }

  /** Get customer's order history. */
  async getOrders(customerId: string, limit = 20, offset = 0) {
    const [orders, total] = await Promise.all([
      CustomerOrdersRepository.findOrders(customerId, limit, offset),
      CustomerOrdersRepository.countOrders(customerId),
    ]);

    return { orders, total };
  }

  /** Get a single order by ID. */
  async getOrderById(customerId: string, orderId: string) {
    const order = await CustomerOrdersRepository.findOrderById(customerId, orderId);

    if (!order) throw new AppError("Order not found", 404);
    return order;
  }

  /**
   * Cancel an order the customer owns.
   *
   * Only early-stage orders ("new" / "accepted") can be cancelled — once the
   * kitchen has started ("preparing" onward) the customer can no longer pull
   * the order. Reserved ingredients are released and any occupied dine-in table
   * is freed, all inside a single transaction.
   *
   * @param actorUserId  The customer's User.id — used as InventoryMovement.createdById (FK-safe).
   */
  async cancelOrder(customerId: string, orderId: string, actorUserId: string) {
    // Ownership scope prevents IDOR — a 404 (not 403) avoids leaking existence.
    const order = await prisma.order.findFirst({
      where:  { id: orderId, customerId },
      select: { id: true, shopId: true, status: true, tableId: true, totalAmount: true },
    });
    if (!order) throw new AppError("Order not found", 404);

    // Early-stage only: once preparing/ready/etc. the kitchen has started.
    const cancellableStatuses = ["new", "accepted"];
    if (!cancellableStatuses.includes(order.status)) {
      throw new AppError(
        `Order can no longer be cancelled (current status: ${order.status})`,
        409,
        "ORDER_NOT_CANCELLABLE",
      );
    }

    const updated = await prisma.$transaction(async (tx) => {
      // Reservation not yet consumed — return reserved ingredients to the pool.
      await releaseReservedInventoryInTx(tx, {
        shopId:  order.shopId,
        orderId: order.id,
        actorUserId,
      });

      // Free the table if this was a dine-in order occupying one.
      if (order.tableId) {
        await tablesService.releaseTableInTx(tx, order.tableId);
      }

      const result = await tx.order.update({
        where: { id: order.id },
        data:  { status: "cancelled" },
      });

      // Notify the shop, mirroring the placeOrder notification pattern.
      await tx.notification.create({
        data: {
          shopId:        order.shopId,
          title:         "Order Cancelled",
          message:       `Order #${order.id.slice(-6).toUpperCase()} was cancelled by the customer.`,
          type:          "warning",
          referenceId:   order.id,
          referenceType: "order",
        },
      });

      return result;
    });

    // Notify shop clients in real time (non-fatal).
    try {
      await broadcastShopEvent(order.shopId, "order:updated", {
        orderId: order.id,
        status:  "cancelled",
      });
    } catch { /* non-fatal */ }

    if (order.tableId) {
      try {
        await broadcastShopEvent(order.shopId, "table:status_changed", {
          tableId: order.tableId,
          status:  "available",
        });
      } catch { /* non-fatal */ }
    }

    return updated;
  }

  /**
   * Customer confirms they received their order → marks it delivered.
   * Allowed only once the shop has sent it out ("dispatched") or made it ready
   * for pickup ("ready"), mirroring ALLOWED_TRANSITIONS. Idempotent if already
   * delivered. Once delivered, the order page shows the review prompt.
   */
  async confirmDelivery(customerId: string, orderId: string, actorUserId: string) {
    const order = await prisma.order.findFirst({
      where:  { id: orderId, customerId },
      select: { id: true, shopId: true, status: true, tableId: true, totalAmount: true },
    });
    if (!order) throw new AppError("Order not found", 404);

    // Idempotent — already delivered.
    if (order.status === "delivered") {
      return prisma.order.findUnique({ where: { id: order.id } });
    }

    const confirmableStatuses = ["dispatched", "ready"];
    if (!confirmableStatuses.includes(order.status)) {
      throw new AppError(
        `You can confirm receipt only once your order is on the way (current status: ${order.status}).`,
        409,
        "ORDER_NOT_CONFIRMABLE",
      );
    }

    const updated = await prisma.$transaction(async (tx) => {
      // Free the table if this was a dine-in order occupying one.
      if (order.tableId) {
        await tablesService.releaseTableInTx(tx, order.tableId);
      }

      const result = await tx.order.update({
        where: { id: order.id },
        data:  { status: "delivered" },
      });

      // Award loyalty points on delivery (same as the owner-driven flow).
      // Idempotent inside the service (skips if already earned for this order).
      try {
        await LoyaltyService.awardPointsForOrder(tx, {
          shopId:     order.shopId,
          customerId,
          orderId:    order.id,
          orderTotal: Number(order.totalAmount),
        });
      } catch (err) {
        console.warn(`[Orders] Loyalty award failed on customer confirm for ${order.id}:`, err);
      }

      // Let the shop know the customer confirmed receipt.
      await tx.notification.create({
        data: {
          shopId:        order.shopId,
          title:         "Order Delivered ✅",
          message:       `Order #${order.id.slice(-6).toUpperCase()} was confirmed as received by the customer.`,
          type:          "success",
          referenceId:   order.id,
          referenceType: "order",
        },
      });

      return result;
    });

    try {
      await broadcastShopEvent(order.shopId, "order:updated", {
        orderId: order.id,
        status:  "delivered",
      });
    } catch { /* non-fatal */ }

    if (order.tableId) {
      try {
        await broadcastShopEvent(order.shopId, "table:status_changed", {
          tableId: order.tableId,
          status:  "available",
        });
      } catch { /* non-fatal */ }
    }

    return updated;
  }
}

export default new CustomerOrderService();
