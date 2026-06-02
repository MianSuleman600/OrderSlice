// src/customer/orders/orders.service.ts
//
// Business logic layer — delegates DB access to the repository.
// Enforces shop settings (service window, payment methods, geofence, etc.)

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
      addressId?: string;
      orderType: "delivery" | "takeaway" | "dine_in" | "online";
      paymentType?: string;
      tableNumber?: string;
      notes?: string;
      returnUrl?: string;
      idempotencyKey?: string;
      customerMobile?: string;
    }
  ) {
    // ── Idempotency check ─────────────────────────────────────────────────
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

    // 2. Build order items from cart items
    const orderItemsWithCommission = cart.items.map((ci) => ({
      menuItemId: ci.menuItemId,
      variantId: ci.variantId,
      name: ci.name,
      sizeName: ci.sizeName,
      baseUnitPrice: ci.unitPrice,
      unitPrice: ci.unitPrice,
      quantity: ci.quantity,
      subtotal: Number(ci.unitPrice) * ci.quantity,
      notes: ci.notes,
    }));

    // Calculate subtotal
    const subtotal = orderItemsWithCommission.reduce(
      (sum, item) => sum + item.subtotal,
      0
    );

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
    const totalAmount = Math.round((subtotal + deliveryFee + taxAmount + platformFee) * 100) / 100;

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

    // 4. Create order + items + notification in one transaction
    const order = await CustomerOrdersRepository.transaction(async (tx) => {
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

      // ── Occupy table for dine-in orders ──────────────────────────────────
      if (data.orderType === "dine_in" && data.tableNumber) {
        const tableId = await tablesService.occupyTableInTx(tx, cart.shopId, data.tableNumber);
        await tx.order.update({
          where: { id: newOrder.id },
          data:  { tableId },
        });
        (newOrder as any).tableId = tableId;
      }

      // Snapshot cart items into order items
      await CustomerOrdersRepository.createOrderItemsInTx(
        tx,
        orderItemsWithCommission.map((item) => ({
          ...item,
          orderId: newOrder.id,
        })),
      );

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
}

export default new CustomerOrderService();
