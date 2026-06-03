// src/features/orders/orders.service.ts
import { Prisma }   from "../../../generated/prisma/client.js";
import { prisma }   from "../../config/prisma.js";
import { AppError } from "../../utils/AppError.js";
import {
  OrderStatus,
  OrderType,
  NotificationType,
  ALLOWED_TRANSITIONS,
  STATUS_NOTIFICATION_TYPE,
} from "./orders.enums.js";
import type {
  CreateOrderDTO,
  UpdateOrderStatusDTO,
  GetOrdersQueryDTO,
} from "./orders.schema.js";
import {
  reserveOrderInventoryInTx,
  consumeReservedInventoryInTx,
  releaseReservedInventoryInTx,
  restockConsumedInventoryInTx,
  syncInventoryAlertNotifications,
  parseSelectedModifiers,
} from "../inventory/inventory.service.js";
import { toNumber } from "../../admin/shared/admin.utils.js";
import { broadcastShopEvent } from "../../core/realtime/shopBroadcast.js";
import { emitOrderStatus, emitNewOrder } from "../../core/realtime/orderEmitter.js";
import { orderQueue } from "../../queues/queues.js";
import { isShopOpenNow } from "../../utils/time.utils.js";
import { isWithinServiceRadius } from "../../utils/geo.utils.js";
import { LoyaltyService } from "../shop/loyalty.service.js";
import { QuotaService } from "../../services/quota.service.js";
import { ReceiptService } from "../../services/receipt.service.js";
import customerNotificationsService from "../../customer/notifications/notifications.service.js";
import tablesService from "../tables/tables.service.js";

// ─── Prisma relation shape ────────────────────────────────────────────────────

const orderInclude = {
  items: true,
  customer: {
    include: {
      profile: {
        include: { user: { select: { email: true } } },
      },
    },
  },
  address: {
    select: {
      id:           true,
      label:        true,
      addressLine1: true,
      addressLine2: true,
      city:         true,
      latitude:     true,
      longitude:    true,
      isDefault:    true,
    },
  },
  paymentTransactions: {
    orderBy: { createdAt: "desc" },
    take: 1,
  },
} satisfies Prisma.OrderInclude;

type OrderWithRelations = Prisma.OrderGetPayload<{ include: typeof orderInclude }>;

// ─── Helper: normalize JSON payment methods ───────────────────────────────────

const DEFAULT_PAYMENT_METHODS = ["cash"] as const;

function normalizePaymentMethods(value: unknown): string[] {
  if (!Array.isArray(value)) return [...DEFAULT_PAYMENT_METHODS];
  const allGateways = ["jazzcash", "easypaisa"];
  const result: string[] = [];

  for (const method of value) {
    if (typeof method !== "string") continue;
    if (method === "cash") { result.push("cash"); }

    else if (method === "online") { result.push(...allGateways); }
    else if (allGateways.includes(method)) { result.push(method); }
  }

  return result.length > 0 ? [...new Set(result)] : [...DEFAULT_PAYMENT_METHODS];
}

// ─── Service ─────────────────────────────────────────────────────────────────

class OrdersService {
  // ── createOrder ───────────────────────────────────────────────────────────

  /**
   * @param data        Validated CreateOrderDTO (shopId injected by controller)
   * @param actorUserId User.id of the operator placing the order.
   *                    Passed to inventory reservation as createdById — must be
   *                    a valid User FK, never a hardcoded "system" string.
   */
  async createOrder(
    data:        CreateOrderDTO,
    actorUserId: string,
  ): Promise<OrderWithRelations> {
    // ── Single query: load shop + ALL settings ───────────────────────────────
    const shop = await prisma.shop.findUnique({
      where: { id: data.shopId },
      select: {
        status:            true,
        isAcceptingOrders: true,
        settings:          true,
      },
    });

    if (!shop) {
      throw new AppError("Shop not found", 404);
    }

    if (shop.status !== "active") {
      throw new AppError(`This shop is currently ${shop.status}`, 403);
    }

    if (!shop.isAcceptingOrders) {
      throw new AppError("This shop is not currently accepting orders", 503);
    }

    const settings = shop.settings;

    // ── Enforce: Service Window (timezone-aware) ─────────────────────────────
    // When allowPreOrders is enabled, skip the closed-hours check so orders
    // can be accepted even when the shop is currently closed.
    const allowPreOrders = settings?.allowPreOrders ?? false;

    if (settings && !allowPreOrders) {
      const shopOpen = isShopOpenNow(
        settings.openingMinutes,
        settings.closingMinutes,
        settings.timezone,
      );
      if (!shopOpen) {
        throw new AppError("Shop is currently closed. Please order during business hours.", 503, "SHOP_CLOSED");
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
          shopId: data.shopId,
          status: { in: ["new", "accepted", "preparing", "ready"] },
        },
      });

      if (activeCount >= settings.maxConcurrentOrders) {
        throw new AppError(
          `Shop has reached its maximum capacity of ${settings.maxConcurrentOrders} concurrent orders. Please try again shortly.`,
          503,
          "MAX_CONCURRENT_ORDERS",
        );
      }
    }

    // ── Enforce: Delivery Geofence ───────────────────────────────────────────
    if (
      settings &&
      data.addressId &&
      (data.orderType === "delivery" || data.orderType === "online")
    ) {
      const address = await prisma.customerAddress.findFirst({
        where:  { id: data.addressId },
        select: { latitude: true, longitude: true },
      });

      if (address) {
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

    const order = await prisma.$transaction(async (tx): Promise<OrderWithRelations> => {
      // ── Validate delivery address ownership (prevent IDOR) ───────────────
      if (data.addressId) {
        // customerId presence enforced by schema superRefine
        const address = await tx.customerAddress.findFirst({
          where:  { id: data.addressId, customerId: data.customerId! },
          select: { id: true },
        });
        if (!address) throw new AppError("Delivery address not found for this customer", 404);
      }

      // ── Bulk-load menu items and variants in two parallel queries ─────────
      const menuItemIds = [...new Set(data.items.map((i) => i.menuItemId))];
      const variantIds  = [
        ...new Set(data.items.flatMap((i) => (i.variantId ? [i.variantId] : []))),
      ];

      const [menuItems, variants] = await Promise.all([
        tx.menuItem.findMany({
          where:  { shopId: data.shopId, id: { in: menuItemIds } },
          select: {
            id:           true,
            name:         true,
            hasVariants:  true,
            isActive:     true,
            sellingPrice: true,
          },
        }),
        variantIds.length === 0
          ? Promise.resolve([])
          : tx.variant.findMany({
              where:  { shopId: data.shopId, id: { in: variantIds } },
              select: {
                id:           true,
                menuItemId:   true,
                sizeName:     true,
                isAvailable:  true,
                sellingPrice: true,
              },
            }),
      ]);

      const menuItemById     = new Map(menuItems.map((m) => [m.id, m]));
      const variantById      = new Map(variants.map((v) => [v.id, v]));

      // ── Build price-snapshot items ─────────────────────────────────────────
      const itemSnapshots = await Promise.all(
        data.items.map(async (item) => {
          const menuItem = menuItemById.get(item.menuItemId);
          if (!menuItem)          throw new AppError(`Menu item not found: ${item.menuItemId}`, 404);
          if (!menuItem.isActive) throw new AppError(`Menu item unavailable: ${menuItem.name}`, 409);

          let sizeName:      string | null = null;
          let baseUnitPrice: number        = toNumber(menuItem.sellingPrice);

          if (menuItem.hasVariants) {
            if (!item.variantId) throw new AppError(`Variant required for: ${menuItem.name}`, 400);

            const variant = variantById.get(item.variantId);
            if (!variant || variant.menuItemId !== item.menuItemId) {
              throw new AppError(`Variant not found: ${item.variantId}`, 404);
            }
            if (!variant.isAvailable) {
              throw new AppError(`Variant unavailable: ${variant.sizeName}`, 409);
            }

            sizeName      = variant.sizeName;
            baseUnitPrice = toNumber(variant.sellingPrice);
          } else if (item.variantId) {
            throw new AppError(`Item does not support variants: ${menuItem.name}`, 400);
          }

          if (baseUnitPrice < 0) {
            throw new AppError(`Invalid negative price for item: ${menuItem.name}`, 422);
          }

          const subtotal = new Prisma.Decimal(baseUnitPrice)
            .mul(item.quantity)
            .toDecimalPlaces(2)
            .toNumber();

          return {
            menuItemId:           item.menuItemId,
            variantId:            item.variantId ?? null,
            name:                 menuItem.name,
            sizeName,
            baseUnitPrice,
            unitPrice:            baseUnitPrice,
            quantity:             item.quantity,
            subtotal,
            notes:                item.notes ?? null,
            // Persisted so reserve/consume can account for modifier-driven
            // ingredient deltas. Dashboard order DTO does not yet capture
            // modifier selections — defaults to [] until it does.
            selectedModifiers:    [] as Array<{ modifierId: string; quantity?: number }>,
          };
        })
    );

    // Decimal accumulation to avoid float rounding across many items
      const subtotal = itemSnapshots
        .reduce(
          (acc, s) => acc.add(new Prisma.Decimal(s.subtotal)),
          new Prisma.Decimal(0),
        )
        .toDecimalPlaces(2)
        .toNumber();

      // ── Enforce: Minimum Order Amount ──────────────────────────────────────
      if (settings && settings.minOrderAmount > 0 && subtotal < settings.minOrderAmount) {
        throw new AppError(
          `Minimum order amount is Rs. ${settings.minOrderAmount}. Your total is Rs. ${subtotal}.`,
          400,
          "MIN_ORDER_AMOUNT",
        );
      }

      // ── Calculate Delivery Fee ───────────────────────────────────────────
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

      // ── Calculate Tax ────────────────────────────────────────────────────
      const taxRate = settings?.taxRate ?? 0;
      const taxAmount = new Prisma.Decimal(subtotal).mul(taxRate).toDecimalPlaces(2).toNumber();

      // ── Platform Fee ─────────────────────────────────────────────────────
      const platformFee = 0;

      // ── Total ────────────────────────────────────────────────────────────
      const totalAmount = new Prisma.Decimal(subtotal)
        .add(deliveryFee)
        .add(taxAmount)
        .add(platformFee)
        .toDecimalPlaces(2)
        .toNumber();

      // ── Enforce: subscription must be active + within monthly order limit ──
      // (expired/cancelled → blocked; past_due → grace, allowed.)
      await QuotaService.assertOrderAllowed(data.shopId);

      // ── Enforce: Daily order quota ────────────────────────────────────────
      const todayStart = new Date();
      todayStart.setUTCHours(0, 0, 0, 0);
      const todayOrderCount = await tx.order.count({
        where: { shopId: data.shopId, createdAt: { gte: todayStart } },
      });
      await QuotaService.assertWithinQuota(data.shopId, "ordersPerDay", todayOrderCount, tx);

      // ── Track monthly order count on subscription ─────────────────────────
      await tx.subscription.upsert({
        where:  { shopId: data.shopId },
        update: { orderCount: { increment: 1 } },
        create: { shopId: data.shopId, planId: "monthly", status: "active", orderCount: 1 },
      });

      // ── Persist order + items in one create ───────────────────────────────
      const created = await tx.order.create({
        data: {
          shopId:      data.shopId,
          customerId:  data.customerId  ?? null,
          addressId:   data.addressId   ?? null,
          tableNumber: data.tableNumber ?? null,
          status:      OrderStatus.new,
          orderType:   data.orderType,
          paymentType: data.paymentType as any,
          notes:       data.notes       ?? null,
          totalAmount,
          taxAmount,
          deliveryFee,
          platformFee,
          items: { create: itemSnapshots },
        },
        include: orderInclude,
      }) as OrderWithRelations;

      // ── Occupy table for dine-in orders ──────────────────────────────────
      if (data.orderType === OrderType.dine_in && data.tableNumber) {
        const tableId = await tablesService.occupyTableInTx(tx, data.shopId, data.tableNumber);
        await tx.order.update({
          where: { id: created.id },
          data:  { tableId },
        });
        created.tableId = tableId;
      }

      // ── Reserve inventory (soft guarantee, non-fatal) ──────────────────────
      //
      // Why non-fatal? Reservation is a soft guarantee that blocks double-booking
      // of the same stock. Failing to reserve does NOT invalidate the order —
      // the operator can reject it manually if stock is truly insufficient.
      // The hard deduction (currentStock decrement) happens at "preparing".
      //
      // actorUserId is passed so InventoryMovement.createdById is always a
      // valid User FK — never the illegal "system" string.
      const reservation = await reserveOrderInventoryInTx(tx, {
        shopId:      data.shopId,
        orderId:     created.id,
        actorUserId,
        orderItems:  created.items.map((i) => ({
          menuItemId: i.menuItemId,
          variantId:  i.variantId,
          quantity:   i.quantity,
          modifiers:  parseSelectedModifiers(i.selectedModifiers),
        })),
      });

      if (!reservation.reserved && reservation.errors.length > 0) {
        console.warn(
          `[Orders] Partial inventory reservation for order ${created.id}:`,
          reservation.errors,
        );
      }

      // ── Auto-accept logic ─────────────────────────────────────────────────
      //
      // When the shop has autoAcceptOrders enabled, automatically transition
      // new orders to "accepted" if the hourly threshold hasn't been exceeded.
      if (settings?.autoAcceptOrders) {
        const oneHourAgo = new Date(Date.now() - 3_600_000);
        const recentOrderCount = await tx.order.count({
          where: {
            shopId:    data.shopId,
            createdAt: { gte: oneHourAgo },
            status:    { not: "cancelled" },
          },
        });

        if (recentOrderCount < (settings.autoAcceptThresholdPerHour ?? 50)) {
          await tx.order.update({
            where: { id: created.id },
            data:  { status: OrderStatus.accepted },
          });
          // Refresh the created object to reflect the new status
          created.status = OrderStatus.accepted;
        }
      }

      // ── Create in-app notification ─────────────────────────────────────────
      const statusLabel = created.status === OrderStatus.accepted
        ? "Auto-Accepted"
        : "New Order Received";

      await tx.notification.create({
        data: {
          shopId:        data.shopId,
          title:         statusLabel,
          message:       `Order #${created.id.slice(-6).toUpperCase()} · ${data.orderType} · PKR ${totalAmount.toFixed(2)}`,
          type:          NotificationType.info,
          referenceId:   created.id,
          referenceType: "order",
        },
      });

      return created;
    });

    // Broadcast outside the transaction — DB commit is final at this point
    await broadcastShopEvent(data.shopId, "order:created", {
      orderId:     order.id,
      orderType:   order.orderType,
      totalAmount: order.totalAmount,
      status:      order.status,
    });

    // Notify clients of table status change for dine-in orders
    if (order.tableId) {
      await broadcastShopEvent(data.shopId, "table:status_changed", {
        tableId:     order.tableId,
        tableNumber: order.tableNumber,
        status:      "occupied",
      });
    }

    // Socket.io realtime push
    try {
      emitNewOrder(data.shopId, order);
    } catch { /* non-fatal */ }

    // Enqueue delayed auto-cancel job (non-blocking)
    if (order.status === "new" && settings?.orderRejectionTimeoutMinutes) {
      orderQueue.add("order_auto_cancel", {
        type: "order_auto_cancel",
        shopId: data.shopId,
        orderId: order.id,
        timeoutMinutes: settings.orderRejectionTimeoutMinutes,
      }, {
        delay: settings.orderRejectionTimeoutMinutes * 60 * 1000,
        attempts: 3,
      }).catch(() => { /* queue may be unavailable */ });
    }

    // Notify customer that order was placed
    if (data.customerId) {
      customerNotificationsService.sendOrderStatusToCustomer(
        data.shopId,
        data.customerId,
        order.id,
        order.status === "accepted" ? "accepted" : "new",
        order.status === "accepted"
          ? `Your order #${order.id.slice(-6).toUpperCase()} has been placed and auto-accepted!`
          : `Your order #${order.id.slice(-6).toUpperCase()} has been placed successfully. The shop will confirm shortly.`,
      );
    }

    return order;
  }

  // ── getOrderById ──────────────────────────────────────────────────────────

  async getOrderById(shopId: string, orderId: string): Promise<OrderWithRelations> {
    const order = await prisma.order.findFirst({
      where:   { id: orderId, shopId },
      include: orderInclude,
    });
    if (!order) throw new AppError("Order not found", 404);
    return order;
  }

  // ── getOrders ─────────────────────────────────────────────────────────────

  async getOrders(shopId: string, query: GetOrdersQueryDTO) {
    const {
      cursor,
      limit,
      status,
      orderType,
      customerId,
      sortBy,
      sortOrder,
      fromDate,
      toDate,
    } = query;

    const where: Prisma.OrderWhereInput = {
      shopId,
      ...(status     ? { status }     : {}),
      ...(orderType  ? { orderType }  : {}),
      // customerId filter — used by customer-facing order history screens
      ...(customerId ? { customerId } : {}),
      ...((fromDate || toDate)
        ? {
            createdAt: {
              ...(fromDate ? { gte: new Date(fromDate) } : {}),
              ...(toDate   ? { lte: new Date(toDate)   } : {}),
            },
          }
        : {}),
    };

    const [orders, total] = await Promise.all([
      prisma.order.findMany({
        where,
        orderBy: { [sortBy]: sortOrder },
        take:    limit,
        ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
        include: orderInclude,
      }),
      prisma.order.count({ where }),
    ]);

    return {
      orders,
      total,
      nextCursor: orders.length === limit ? (orders[orders.length - 1]?.id ?? null) : null,
      limit,
    };
  }

  // ── updateOrderStatus ─────────────────────────────────────────────────────

  async updateOrderStatus(
    shopId:      string,
    orderId:     string,
    data:        UpdateOrderStatusDTO,
    actorUserId: string,
    performedBy: string,           // always resolved to at least userId in controller
  ): Promise<OrderWithRelations> {
    const nextStatus = data.status as OrderStatus;

    // Return both the updated order AND the previousStatus from the transaction.
    // This is the only correct way to get previousStatus — reading it INSIDE the
    // transaction after acquiring the row lock, before the update is applied.
    // Returning it here avoids a second DB round-trip and avoids the previous bug
    // where data.status (= nextStatus) was mistakenly used as previousStatus.
    const { updated, previousStatus } = await prisma.$transaction(
      async (tx): Promise<{ updated: OrderWithRelations; previousStatus: OrderStatus }> => {
        /**
         * Pessimistic row-lock on the Order row.
         * Prevents two concurrent PATCH requests (e.g. double-click) from both
         * reading status="new", both passing the guard, and writing conflicting
         * next states.
         *
         * The shopId filter means cross-tenant lock attempts match zero rows —
         * they never acquire a lock, which is safe.
         */
        await tx.$executeRaw`
          SELECT 1 FROM "Order"
          WHERE id = ${orderId} AND "shopId" = ${shopId}
          FOR UPDATE
        `;

        const order = await tx.order.findFirst({
          where:   { id: orderId, shopId },
          include: orderInclude,
        });
        if (!order) throw new AppError("Order not found", 404);

        const currentStatus = order.status as OrderStatus;
        const allowed       = ALLOWED_TRANSITIONS[currentStatus] ?? [];

        if (!allowed.includes(nextStatus)) {
          throw new AppError(
            `Cannot transition from "${currentStatus}" to "${nextStatus}". ` +
            `Allowed: [${allowed.join(", ") || "none"}]`,
            422,
          );
        }

        // ── Inventory lifecycle hooks ────────────────────────────────────────
        //
        //  new       → (reservation already done in createOrder)
        //  accepted  → no inventory change
        //  preparing → consume reservation (decrement currentStock + reservedStock)
        //  ready     → no inventory change
        //  dispatched / delivered → no inventory change
        //  cancelled → release reservation IF cancelled before preparation
        //              (stock already consumed at preparing — requires manual adjustment)

        if (nextStatus === OrderStatus.preparing) {
          const deduction = await consumeReservedInventoryInTx(tx, {
            shopId,
            orderId,
            actorUserId,
            performedBy,
          });

          if (!deduction.applied && !deduction.alreadyProcessed) {
            const reason = deduction.errors.length > 0
              ? `Inventory error(s): ${deduction.errors.join("; ")}`
              : "Inventory deduction failed";
            throw new AppError(reason, 400);
          }
        }

        if (nextStatus === OrderStatus.cancelled) {
          const cancellableStatuses: OrderStatus[] = [
            OrderStatus.new,
            OrderStatus.accepted,
          ];

          if (cancellableStatuses.includes(currentStatus)) {
            // Reservation not yet consumed — safe to release
            await releaseReservedInventoryInTx(tx, {
              shopId,
              orderId,
              actorUserId,
            });
          } else {
            // Stock was already consumed at "preparing" — automatically credit
            // the consumed quantities back so inventory never silently drifts.
            const restock = await restockConsumedInventoryInTx(tx, {
              shopId,
              orderId,
              actorUserId,
              performedBy,
            });
            if (restock.restocked) {
              console.info(
                `[Orders] Order ${orderId} cancelled at status="${currentStatus}" — ` +
                `auto-restocked ${restock.itemCount} inventory item(s).`,
              );
            }
          }
        }

        const result = await tx.order.update({
          where:   { id: orderId },
          data:    { status: nextStatus },
          include: orderInclude,
        });

        // ── Release table on terminal statuses ──────────────────────────────
        if (
          order.tableId &&
          (nextStatus === OrderStatus.delivered || nextStatus === OrderStatus.cancelled)
        ) {
          await tablesService.releaseTableInTx(tx, order.tableId);
        }

        // ── Notification with status-appropriate type ────────────────────────
        // cancelled → warning | delivered/ready → success | everything else → info
        const notifType = STATUS_NOTIFICATION_TYPE[nextStatus] ?? NotificationType.info;

        // Extra context when an order is cancelled after stock was already consumed
        const cancelledLateNote =
          nextStatus === OrderStatus.cancelled &&
          ![OrderStatus.new, OrderStatus.accepted].includes(currentStatus)
            ? " Consumed stock was automatically restocked."
            : "";

        await tx.notification.create({
          data: {
            shopId,
            title:         `Order #${orderId.slice(-6).toUpperCase()} — ${nextStatus}`,
            message:       `Status changed from ${currentStatus} to ${nextStatus} by ${performedBy}.${cancelledLateNote}`,
            type:          notifType,
            referenceId:   orderId,
            referenceType: "order",
          },
        });

        // ── Loyalty Points: award on delivery ────────────────────────────────
        if (nextStatus === OrderStatus.delivered && result.customerId) {
          try {
            await LoyaltyService.awardPointsForOrder(tx, {
              shopId,
              customerId: result.customerId,
              orderId,
              orderTotal: Number(result.totalAmount),
            });
          } catch (err) {
            console.warn(`[Orders] Loyalty points award failed for order ${orderId}:`, err);
          }
        }

        // ── Receipt: send on delivery ─────────────────────────────────────────
        if (nextStatus === OrderStatus.delivered && result.customerId) {
          try {
            const customer = await tx.customer.findUnique({
              where: { id: result.customerId },
              include: { profile: { include: { user: { select: { email: true } } } } },
            });
            const shopProfile = await tx.shopProfile.findUnique({ where: { shopId } });
            if (customer && shopProfile) {
              ReceiptService.sendReceipt(result, {
                email: customer.profile?.user?.email,
                phone: customer.profile?.phone,
              }, shopProfile.shopName ?? 'Shop');
            }
          } catch (err) {
            console.warn(`[Orders] Receipt sending failed for order ${orderId}:`, err);
          }
        }

        // ✅ Return previousStatus (= currentStatus captured BEFORE the update)
        // alongside the updated order so the broadcast below can use the real value.
        return { updated: result, previousStatus: currentStatus };
      },
    );

    await broadcastShopEvent(shopId, "order:status_changed", {
      orderId,
      previousStatus,
      newStatus: nextStatus,
    });

    // Notify clients if table status changed (delivered/cancelled releases the table)
    if (
      updated.tableId &&
      (nextStatus === OrderStatus.delivered || nextStatus === OrderStatus.cancelled)
    ) {
      await broadcastShopEvent(shopId, "table:status_changed", {
        tableId:     updated.tableId,
        tableNumber: updated.tableNumber,
        status:      "available",
      });
    }

    try {
      emitOrderStatus(shopId, updated.customerId, updated);
    } catch { /* non-fatal */ }

    if (updated.customerId) {
      customerNotificationsService.sendOrderStatusToCustomer(
        shopId,
        updated.customerId,
        orderId,
        nextStatus,
      );
    }

    return updated;
  }
}

export default new OrdersService();
