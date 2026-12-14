// src/customer/orders/orders.service.ts
import { captureOrderImages, describeOrderItems, orderImageSelect } from "../../features/Upload/media.order.js";
//
// Business logic layer — delegates DB access to the repository.
// Enforces shop settings (service window, payment methods, geofence, etc.)

import { createHash } from "node:crypto";
import { Prisma, type PaymentType } from "../../../generated/prisma/client.js";
import { CustomerOrdersRepository } from "./orders.repository.js";
import { AppError } from "../../utils/AppError.js";
import { emitNewOrder, emitOrderStatus } from "../../core/realtime/orderEmitter.js";
import { isShopOpenNow } from "../../utils/time.utils.js";
import { assertDeliveryRadius, deliveryRecipient, normalizePakistaniMobile } from "../addresses/deliveryAddress.js";
import { guestEmailSuffix } from "../../core/auth/guestCustomer.js";
import { inspectCheckout, isDeliveryCash } from "./checkoutProtection.js";
import { assertPhoneNotBlocked } from "./phoneBlock.js";
import { prisma } from "../../config/prisma.js";
import paymentService from "../../features/payments/payment.service.js";
import groupOrderService from "./group.service.js";
import tablesService from "../../features/tables/tables.service.js";
import { LoyaltyService } from "../../features/shop/loyalty.service.js";
import { QuotaService } from "../../services/quota.service.js";
import { prepareHybridOrder } from "../../features/billing/billing.service.js";
import { getPlatformAdminState } from "../../admin/shared/admin.store.js";
import {
  reserveOrderInventoryInTx,
  releaseReservedInventoryInTx,
  parseSelectedModifiers,
} from "../../features/inventory/inventory.service.js";
import { sendOrderConfirmationEmail } from "../../utils/sendOrderConfirmationEmail.js";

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
      paymentType?: PaymentType;
      tableNumber?: string;
      notes?: string;
      returnUrl?: string;
      idempotencyKey?: string;
      customerMobile?: string;
      checkoutPhone?: string;
      redeemPoints?: number;
    }
  ) {
    const { idempotencyKey } = data;
    const fingerprint = idempotencyKey
      ? createHash("sha256").update(JSON.stringify([
          data.orderType, data.addressId, data.paymentType, data.tableNumber,
          data.notes, data.returnUrl, data.customerMobile, data.redeemPoints,
          ...(data.checkoutPhone === undefined ? [] : [normalizePakistaniMobile(data.checkoutPhone)]),
        ])).digest("hex")
      : null;

    const replayOrder = async () => {
      if (!idempotencyKey) return null;
      const existing = await prisma.order.findFirst({
        where: { customerId, idempotencyKey },
        omit: { idempotencyFingerprint: false },
      });
      if (!existing) return null;
      const { idempotencyFingerprint, ...order } = existing;
      // Legacy orders have no fingerprint but remain replayable by their customer.
      if (idempotencyFingerprint != null && idempotencyFingerprint !== fingerprint) {
        throw new AppError(
          "This checkout key was already used with different order details",
          409,
          "IDEMPOTENCY_CONFLICT",
        );
      }
      return { order, payment: null };
    };

    const previousOrder = await replayOrder();
    if (previousOrder) return previousOrder;

    // 1. Get the cart with items + full settings
    const cart = await CustomerOrdersRepository.findCartWithItems(customerId);

    if (!cart || cart.items.length === 0) {
      // A concurrent checkout may have committed between the lookup and cart read.
      const completedOrder = await replayOrder();
      if (completedOrder) return completedOrder;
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
    // We look the menu item / variant / deal back up scoped to the cart's shop
    // and use the live price as the authoritative unit price.
    //
    // Deal items are a special case: they have variantId=null (the deal covers a
    // bundle at a single deal price) so the regular variant-required check must
    // be skipped for them, and pricing must come from Deal.dealPrice not
    // MenuItem.sellingPrice.
    const menuItemIds = [...new Set(cart.items.map((ci) => ci.menuItemId))];
    const variantIds  = [
      ...new Set(cart.items.flatMap((ci) => (ci.variantId ? [ci.variantId] : []))),
    ];
    const dealIds = [...new Set(cart.items.flatMap((ci) => (ci.dealId ? [ci.dealId] : [])))];

    const [menuItems, variants, deals, modifierGroups] = await Promise.all([
      CustomerOrdersRepository.findMenuItemsInTx(prisma, cart.shopId, menuItemIds),
      CustomerOrdersRepository.findVariantsInTx(prisma, cart.shopId, variantIds),
      dealIds.length > 0
        ? prisma.deal.findMany({
            where:  { id: { in: dealIds }, shopId: cart.shopId, isActive: true },
            select: { id: true, title: true, dealPrice: true, ...orderImageSelect },
          })
        : Promise.resolve([]),
      menuItemIds.length > 0 && CustomerOrdersRepository.findModifierGroupsByMenuItemIdsInTx
        ? CustomerOrdersRepository.findModifierGroupsByMenuItemIdsInTx(prisma, cart.shopId, menuItemIds)
        : Promise.resolve([]),
    ]);
    const menuItemById = new Map(menuItems.map((m) => [m.id, m]));
    const variantById  = new Map(variants.map((v) => [v.id, v]));
    const dealById     = new Map(deals.map((d) => [d.id, d]));
    const modifierOptionByKey = new Map<string, { priceAdjustment: number; isAvailable: boolean; name: string }>();
    for (const group of modifierGroups) {
      for (const opt of group.options) {
        modifierOptionByKey.set(`${group.menuItemId}:${opt.id}`, {
          priceAdjustment: Number(opt.priceAdjustment),
          isAvailable: opt.isAvailable,
          name: opt.name,
        });
      }
    }

    const orderItemsWithCommission = cart.items.map((ci) => {
      const menuItem = menuItemById.get(ci.menuItemId);
      if (!menuItem)          throw new AppError(`Menu item not found: ${ci.menuItemId}`, 404);
      if (!menuItem.isActive || (menuItem as { deletedAt?: Date | null }).deletedAt) {
        throw new AppError(`Menu item unavailable: ${menuItem.name}`, 409);
      }

      let name:      string        = menuItem.name;
      let sizeName:  string | null = null;
      let unitPrice: number;

      if (ci.dealId) {
        // ── Deal item: price from Deal.dealPrice, no variant required ──────────
        const deal = dealById.get(ci.dealId);
        if (!deal) throw new AppError(`Deal is no longer available`, 410);
        unitPrice = Number(deal.dealPrice);
        name      = deal.title;
      } else if (ci.variantId) {
        // ── Variant item: price from Variant.sellingPrice ──────────────────────
        const variant = variantById.get(ci.variantId);
        if (!variant || variant.menuItemId !== ci.menuItemId) {
          throw new AppError(`Variant not found: ${ci.variantId}`, 404);
        }
        if (!variant.isAvailable) {
          throw new AppError(`Variant unavailable: ${variant.sizeName}`, 409);
        }
        sizeName  = variant.sizeName;
        unitPrice = Number(variant.sellingPrice ?? menuItem.sellingPrice);
        name      = `${menuItem.name} (${sizeName})`;
      } else if (menuItem.hasVariants) {
        // ── Regular item that requires a variant but none selected ─────────────
        throw new AppError(`Variant required for: ${menuItem.name}`, 400);
      } else {
        // ── Regular item with no variants ──────────────────────────────────────
        unitPrice = Number(menuItem.sellingPrice);
      }

      const parsedModifiers = parseSelectedModifiers(Array.isArray(ci.selectedModifiers)
        ? ci.selectedModifiers.map(entry => entry && typeof entry === "object" && !Array.isArray(entry) && typeof entry.optionId === "string"
          ? { modifierId: entry.optionId, quantity: 1 }
          : entry)
        : ci.selectedModifiers);
      if (!ci.dealId && parsedModifiers.length > 0 && modifierOptionByKey.size > 0) {
        let modDelta = new Prisma.Decimal(0);
        for (const mod of parsedModifiers) {
          const liveOpt = modifierOptionByKey.get(`${ci.menuItemId}:${mod.modifierId}`);
          if (!liveOpt) {
            throw new AppError(`Modifier no longer valid for ${menuItem.name}`, 409);
          }
          if (!liveOpt.isAvailable) {
            throw new AppError(`Option "${liveOpt.name}" is no longer available`, 409);
          }
          modDelta = modDelta.add(new Prisma.Decimal(liveOpt.priceAdjustment).mul(mod.quantity ?? 1));
        }
        unitPrice = new Prisma.Decimal(unitPrice).add(modDelta).toDecimalPlaces(2).toNumber();
      }

      if (unitPrice < 0) {
        throw new AppError(`Invalid price for item: ${name}`, 422);
      }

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
        selectedModifiers: parsedModifiers,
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
      const fee = Number(settings.deliveryFee ?? 50);
      const freeMin = Number(settings.freeDeliveryMin ?? 0);
      if (freeMin > 0 && subtotal >= freeMin) {
        deliveryFee = 0;
      } else {
        deliveryFee = fee;
      }
    }

    // ── Calculate Tax ────────────────────────────────────────────────────────
    const taxRate = settings?.taxRate ?? 0;
    const taxAmount = Math.round(subtotal * taxRate * 100) / 100;

    // ── Total (customer does NOT see platform fee — it is deducted from shop payout) ──
    const preDiscountTotal = Math.round((subtotal + deliveryFee + taxAmount) * 100) / 100;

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
    const deliveryAddress = data.orderType === "delivery" && data.addressId
      ? await CustomerOrdersRepository.findAddress(customerId, data.addressId)
      : null;
    if (data.orderType === "delivery") {
      const address = deliveryAddress;
      if (!address) throw new AppError("Delivery address not found", 404);

      assertDeliveryRadius(settings ?? null, address);
    }
    const recipient = deliveryAddress ? deliveryRecipient(deliveryAddress) : null;
    const customerContact = await prisma.customer.findUnique({ where: { id: customerId }, select: { profile: { select: { phone: true } } } });
    const checkoutPhone = normalizePakistaniMobile(data.checkoutPhone || customerContact?.profile.phone || data.customerMobile);
    if (data.checkoutPhone && !checkoutPhone) throw new AppError("Enter a valid Pakistani mobile number", 422, "INVALID_CHECKOUT_PHONE");
    if (!checkoutPhone) {
      throw new AppError(
        "Enter your mobile number in 03XXXXXXXXX format",
        422,
        "CHECKOUT_PHONE_REQUIRED",
      );
    }
    await assertPhoneNotBlocked(checkoutPhone);
    const cod = isDeliveryCash(data.orderType, data.paymentType);

    // 4. Subscription gate — shop must be active + within its monthly order limit
    //    (expired/cancelled → blocked; past_due → grace, allowed).
    //    This is a fast-fail pre-check (rejects clearly-expired subs without
    //    entering the transaction). The AUTHORITATIVE quota enforcement happens
    //    inside the order-creation transaction below via a conditional increment,
    //    so two concurrent orders can never both slip past the monthly limit.
    await QuotaService.assertOrderAllowed(cart.shopId);
    const onlineGateway = data.paymentType === "jazzcash" || data.paymentType === "easypaisa" ? data.paymentType : null;
    if (onlineGateway) await QuotaService.assertFeatureEnabled(cart.shopId, "onlinePayments");

    // 5. Create order + items + notification in one transaction.
    //    The customer-scoped unique constraint is the authoritative replay guard.
    let order: Awaited<ReturnType<typeof CustomerOrdersRepository.createOrderInTx>>;
    try {
      order = await CustomerOrdersRepository.transaction(async (tx) => {
      const hybridFeePaisa = await prepareHybridOrder(tx, cart.shopId);
      // Only legacy plans deduct a commission from payouts. Hybrid order fees are billed separately.
      const platformFee = hybridFeePaisa === null
        ? Math.round(subtotal * (await getPlatformAdminState(tx)).commissionRate * 100) / 100
        : 0;
      const needsShopConfirmation = await inspectCheckout(tx, customerId, checkoutPhone, cod);
      const newOrder = await CustomerOrdersRepository.createOrderInTx(tx, {
        shop:       { connect: { id: cart.shopId } },
        customer:   { connect: { id: customerId } },
        ...(deliveryAddress
          ? {
              address: { connect: { id: deliveryAddress.id } },
              deliveryAddressText: [deliveryAddress.addressLine1, deliveryAddress.addressLine2, deliveryAddress.city].filter(Boolean).join(", "),
              deliveryLandmark: deliveryAddress.landmark,
              deliveryLat: deliveryAddress.latitude,
              deliveryLng: deliveryAddress.longitude,
              ...(deliveryAddress.zoneId && { deliveryZone: { connect: { id: deliveryAddress.zoneId } } }),
              recipientName: recipient?.recipientName ?? null,
              recipientPhone: recipient?.recipientPhone ?? null,
            }
          : {}),
        status: "new",
        orderType: data.orderType,
        totalAmount,
        taxAmount,
        deliveryFee,
        platformFee,
        checkoutPhone,
        customerCheckout: true,
        needsShopConfirmation,
        ...(idempotencyKey ? { idempotencyKey, idempotencyFingerprint: fingerprint } : {}),
        paymentType: data.paymentType ?? (cod ? "cash" : null),
        tableNumber: data.tableNumber ?? null,
        notes: data.notes ?? null,
      });

      if (hybridFeePaisa !== null) {
        await tx.hybridBillingOrder.create({ data: { shopId: cart.shopId, orderId: newOrder.id, feePaisa: hybridFeePaisa } });
      }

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

      const imageKey = await captureOrderImages(tx, [...menuItems, ...deals]);
      // Snapshot cart items into order items (incl. selectedModifiers JSON)
      await CustomerOrdersRepository.createOrderItemsInTx(
        tx,
        orderItemsWithCommission.map((item, index) => ({
          ...item,
          imageKey: imageKey(dealById.get(cart.items[index]!.dealId ?? "")) ?? imageKey(menuItemById.get(item.menuItemId)),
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
      //
      // ATOMIC QUOTA ENFORCEMENT: instead of an unconditional increment (which
      // would let two concurrent orders both pass the pre-check and then both
      // increment past the monthly limit), we only increment when the current
      // orderCount is strictly below the effective limit. If the conditional
      // update matches zero rows, the limit has been hit concurrently and we
      // roll the whole transaction back by throwing.
      //
      // `monthlyOrderLimit === -1` means unlimited — skip the guard entirely.
      const monthlyLimit = await QuotaService.getEffectivePlan(cart.shopId, tx);
      const limitValue = monthlyLimit.monthlyOrderLimit; // -1 = unlimited

      if (limitValue !== -1) {
        // Only increment when still under the limit. The WHERE clause is the lock.
        const claimed = await tx.subscription.updateMany({
          where: {
            shopId:      cart.shopId,
            orderCount:  { lt: limitValue },
          },
          data: { orderCount: { increment: 1 } },
        });

        if (claimed.count === 0) {
          // Either no subscription row exists yet (handled by the create branch
          // below) or the limit was hit. Re-read to distinguish the two cases.
          const existing = await tx.subscription.findUnique({ where: { shopId: cart.shopId } });
          if (existing) {
            throw new AppError(
              `This shop has reached its monthly order limit (${limitValue}) on the ${monthlyLimit.tier} plan. Please upgrade to accept more orders.`,
              429,
              "ORDER_LIMIT_REACHED",
            );
          }
          // No subscription row at all → create one with orderCount = 1.
          await tx.subscription.create({
            data: { shopId: cart.shopId, planId: "monthly", status: "active", orderCount: 1 },
          });
        }
      } else {
        // Unlimited plan — simple upsert + increment.
        await tx.subscription.upsert({
          where:  { shopId: cart.shopId },
          update: { orderCount: { increment: 1 } },
          create: { shopId: cart.shopId, planId: "monthly", status: "active", orderCount: 1 },
        });
      }

      // ── Auto-accept logic ──────────────────────────────────────────────
      if (settings?.autoAcceptOrders && !needsShopConfirmation) {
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
      if ((err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") ||
          (err instanceof AppError && err.code === "COD_ALREADY_ACTIVE")) {
        const completedOrder = await replayOrder();
        if (completedOrder) return completedOrder;
      }
      throw err;
    }

    // Link to active group order if exists
    const linkedOrder = await groupOrderService.linkOrderToActiveGroup(customerId, order.id);
    if (linkedOrder?.groupOrderId) {
      await groupOrderService.recalculateGroupTotal(linkedOrder.groupOrderId);
    }

    try {
      emitNewOrder(cart.shopId, order);
    } catch { /* non-fatal */ }

    // Send order confirmation email (non-fatal — fire and forget)
    void (async () => {
      try {
        const customerRecord = await prisma.customer.findUnique({
          where:   { id: customerId },
          include: { profile: { include: { user: { select: { email: true } } } } },
        });
        const customerEmail = customerRecord?.profile?.user?.email;
        if (customerEmail && !customerEmail.endsWith(guestEmailSuffix)) {
          await sendOrderConfirmationEmail({
            to:          customerEmail,
            orderId:     order.id,
            shopName:    cart.shop.profile?.shopName ?? 'Shop',
            items:       orderItemsWithCommission.map((i) => ({
              name:      i.name,
              quantity:  i.quantity,
              unitPrice: i.unitPrice,
              subtotal:  i.subtotal,
            })),
            subtotal,
            deliveryFee,
            taxAmount,
            totalAmount,
            orderType:   data.orderType,
            paymentType: data.paymentType,
          });
        }
      } catch (err) {
        console.warn("[Orders] Order confirmation email failed:", err);
      }
    })();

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
    let paymentInfo = null;
    if (onlineGateway) {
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
          provider: onlineGateway,
          returnUrl: data.returnUrl ?? `${process.env.FRONTEND_URL ?? "http://localhost:3003"}/orders/${order.id}`,
          customerMobile: data.customerMobile,
          customerEmail: customerRecord?.profile?.user?.email.endsWith(guestEmailSuffix) ? undefined : customerRecord?.profile?.user?.email,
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
    return { ...order, items: await describeOrderItems(order.items) };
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
      emitOrderStatus(order.shopId, customerId, { id: order.id, status: "cancelled" });
    } catch { /* non-fatal */ }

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
      emitOrderStatus(order.shopId, customerId, { id: order.id, status: "delivered" });
    } catch { /* non-fatal */ }

    return updated;
  }
}

export default new CustomerOrderService();
