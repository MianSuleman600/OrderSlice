import { prisma } from "../config/prisma.js";
import { syncInventoryAlertNotifications } from "../features/inventory/inventory.service.js";
import { broadcastShopEvent } from "../core/realtime/shopBroadcast.js";
import { maintenanceQueue } from "../queues/queues.js";
import customerNotificationsService from "../customer/notifications/notifications.service.js";
import { PaymentRepository } from "../features/payments/payment.repository.js";
import { GatewayAdapterRegistry, resolveCredentials } from "../features/payments/gateway.adapter.js";
import { LoyaltyService } from "../features/shop/loyalty.service.js";

async function purgeOldNotifications(): Promise<void> {
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - 30);

  try {
    const { count } = await prisma.notification.deleteMany({
      where: {
        readAt: { not: null, lt: cutoff },
      },
    });
    if (count > 0) {
      console.info(`[Cron] Purged ${count} old notifications`);
    }
  } catch (err) {
    console.error("[Cron] purgeOldNotifications failed:", err);
  }
}

async function cleanStaleReservations(): Promise<void> {
  const cutoff = new Date();
  cutoff.setHours(cutoff.getHours() - 24);

  try {
    const staleOrders = await prisma.order.findMany({
      where: {
        status: "new",
        createdAt: { lt: cutoff },
      },
      select: { id: true, shopId: true },
    });

    if (staleOrders.length === 0) return;

    console.info(`[Cron] Found ${staleOrders.length} stale orders — releasing reservations`);

    for (const order of staleOrders) {
      await prisma.$transaction(async (tx) => {
        const movements = await tx.inventoryMovement.findMany({
          where: {
            shopId: order.shopId,
            referenceId: order.id,
            referenceType: "order",
            type: "reservation",
          },
          select: { id: true, itemId: true, quantity: true },
        });

        if (movements.length === 0) return;

        await tx.inventoryMovement.updateMany({
          where: { id: { in: movements.map((m) => m.id) } },
          data: {
            type: "reservation_release",
            notes: "Auto-released: order stale for >24h",
          },
        });

        for (const mov of movements) {
          await tx.inventoryItem.update({
            where: { id: mov.itemId },
            data: {
              reservedStock: {
                decrement: Math.abs(Number(mov.quantity)),
              },
            },
          });
        }
      });
    }

    if (staleOrders.length > 0) {
      maintenanceQueue.add("stale_reservation_cleanup", {
        type: "stale_reservation_cleanup",
      }).catch(() => {});
    }
  } catch (err) {
    console.error("[Cron] cleanStaleReservations failed:", err);
  }
}

async function expireOldInvites(): Promise<void> {
  try {
    const { count } = await prisma.invite.updateMany({
      where: {
        used: false,
        expiresAt: { lt: new Date() },
      },
      data: { used: true },
    });
    if (count > 0) {
      console.info(`[Cron] Expired ${count} old invites`);
    }
  } catch (err) {
    console.error("[Cron] expireOldInvites failed:", err);
  }
}

async function syncAllInventoryAlerts(): Promise<void> {
  try {
    const shops = await prisma.shop.findMany({
      where: { status: "active" },
      select: { id: true },
    });

    for (const shop of shops) {
      try {
        await syncInventoryAlertNotifications(shop.id);
      } catch {
        // Individual shop failure should not stop the loop
      }
    }

    if (shops.length > 0) {
      console.info(`[Cron] Synced inventory alerts for ${shops.length} shops`);
    }
  } catch (err) {
    console.error("[Cron] syncAllInventoryAlerts failed:", err);
  }
}

async function autoRejectStaleOrders(): Promise<void> {
  try {
    const shops = await prisma.shop.findMany({
      where: { status: "active" },
      select: {
        id: true,
        settings: {
          select: { orderRejectionTimeoutMinutes: true },
        },
      },
    });

    let totalCancelled = 0;

    for (const shop of shops) {
      const timeoutMinutes = shop.settings?.orderRejectionTimeoutMinutes;
      if (!timeoutMinutes || timeoutMinutes <= 0) continue;

      const cutoff = new Date(Date.now() - timeoutMinutes * 60_000);

      const staleOrders = await prisma.order.findMany({
        where: {
          shopId: shop.id,
          status: "new",
          createdAt: { lt: cutoff },
        },
        select: { id: true, customerId: true },
      });

      if (staleOrders.length === 0) continue;

      for (const order of staleOrders) {
        try {
          await prisma.$transaction(async (tx) => {
            await tx.order.update({
              where: { id: order.id },
              data: { status: "cancelled" },
            });

            await tx.inventoryMovement.updateMany({
              where: {
                shopId: shop.id,
                referenceId: order.id,
                referenceType: "order",
                type: "reservation",
              },
              data: {
                type: "reservation_release",
                notes: `Auto-released: order timed out after ${timeoutMinutes} minutes`,
              },
            });

            await tx.notification.create({
              data: {
                shopId: shop.id,
                title: `Order #${order.id.slice(-6).toUpperCase()} Auto-Rejected`,
                message: `Order was automatically cancelled after ${timeoutMinutes} minutes without being accepted.`,
                type: "warning",
                referenceId: order.id,
                referenceType: "order",
              },
            });
          });

          await broadcastShopEvent(shop.id, "order:status_changed", {
            orderId: order.id,
            previousStatus: "new",
            newStatus: "cancelled",
            reason: "auto_timeout",
          });

          if (order.customerId) {
            customerNotificationsService.sendOrderStatusToCustomer(
              shop.id,
              order.customerId,
              order.id,
              "cancelled",
              `Your order #${order.id.slice(-6).toUpperCase()} was automatically cancelled after ${timeoutMinutes} minutes without being accepted by the shop.`,
            );
          }

          totalCancelled++;
        } catch (err) {
          console.error(`[Cron] Failed to auto-reject order ${order.id}:`, err);
        }
      }
    }

    if (totalCancelled > 0) {
      console.info(`[Cron] Auto-rejected ${totalCancelled} stale orders`);
    }
  } catch (err) {
    console.error("[Cron] autoRejectStaleOrders failed:", err);
  }
}

async function archiveOldOrders(): Promise<void> {
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - 90);

  try {
    const oldOrders = await prisma.order.findMany({
      where: {
        status: { in: ["delivered", "cancelled"] },
        updatedAt: { lt: cutoff },
      },
      select: { id: true },
    });

    if (oldOrders.length === 0) return;

    const ids = oldOrders.map((o) => o.id);
    const batchSize = 100;

    for (let i = 0; i < ids.length; i += batchSize) {
      const batch = ids.slice(i, i + batchSize);
      await prisma.$transaction(async (tx) => {
        await tx.orderItem.deleteMany({ where: { orderId: { in: batch } } });
        await tx.notification.deleteMany({ where: { referenceId: { in: batch }, referenceType: "order" } });
        await tx.paymentTransaction.deleteMany({ where: { orderId: { in: batch } } });
        await tx.review.deleteMany({ where: { orderId: { in: batch } } });
        await tx.order.deleteMany({ where: { id: { in: batch } } });
      });
    }

    console.info(`[Cron] Archived ${oldOrders.length} old orders (${ids.length} ids, batch size ${batchSize})`);
  } catch (err) {
    console.error("[Cron] archiveOldOrders failed:", err);
  }
}

async function cleanupAbandonedCarts(): Promise<void> {
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - 7);

  try {
    const oldCarts = await prisma.cart.findMany({
      where: { updatedAt: { lt: cutoff } },
      select: { id: true },
    });

    if (oldCarts.length === 0) return;

    const ids = oldCarts.map((c) => c.id);
    await prisma.cartItem.deleteMany({ where: { cartId: { in: ids } } });
    await prisma.cart.deleteMany({ where: { id: { in: ids } } });

    console.info(`[Cron] Cleaned up ${oldCarts.length} abandoned carts`);
  } catch (err) {
    console.error("[Cron] cleanupAbandonedCarts failed:", err);
  }
}

async function rotateAuthAuditLog(): Promise<void> {
  const cutoff = new Date();
  cutoff.setMonth(cutoff.getMonth() - 6);

  try {
    const { count } = await prisma.authAuditLog.deleteMany({
      where: { createdAt: { lt: cutoff } },
    });
    if (count > 0) {
      console.info(`[Cron] Rotated ${count} old auth audit log entries`);
    }
  } catch (err) {
    console.error("[Cron] rotateAuthAuditLog failed:", err);
  }
}

async function deactivatePastBanners(): Promise<void> {
  try {
    const { count } = await prisma.banner.updateMany({
      where: {
        endDate: { lt: new Date() },
        isActive: true,
      },
      data: { isActive: false },
    });
    if (count > 0) {
      console.info(`[Cron] Deactivated ${count} past-due banners`);
    }
  } catch (err) {
    console.error("[Cron] deactivatePastBanners failed:", err);
  }
}

async function cleanupResolvedAlerts(): Promise<void> {
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - 30);

  try {
    const { count } = await prisma.adminAlert.deleteMany({
      where: {
        status: "resolved",
        resolvedAt: { lt: cutoff },
      },
    });
    if (count > 0) {
      console.info(`[Cron] Cleaned up ${count} resolved alerts`);
    }
  } catch (err) {
    console.error("[Cron] cleanupResolvedAlerts failed:", err);
  }
}

async function releaseStaleReservedTables(): Promise<void> {
  const cutoff = new Date(Date.now() - 30 * 60_000);

  try {
    const staleTables = await prisma.shopTable.findMany({
      where: {
        status:    "reserved",
        updatedAt: { lt: cutoff },
      },
      select: { id: true, shopId: true, tableNumber: true },
    });

    if (staleTables.length === 0) return;

    await prisma.shopTable.updateMany({
      where: { id: { in: staleTables.map((t) => t.id) } },
      data:  { status: "available" },
    });

    for (const table of staleTables) {
      broadcastShopEvent(table.shopId, "table:status_changed", {
        tableId:     table.id,
        tableNumber: table.tableNumber,
        status:      "available",
        reason:      "reservation_ttl_expired",
      }).catch(() => {});
    }

    console.info(`[Cron] Released ${staleTables.length} stale reserved tables`);
  } catch (err) {
    console.error("[Cron] releaseStaleReservedTables failed:", err);
  }
}

// ── Subscription lifecycle ──────────────────────────────────────────────────

async function expirePastDueSubscriptions(): Promise<void> {
  try {
    const result = await prisma.subscription.updateMany({
      where: {
        status: "past_due",
        currentPeriodEnd: { lt: new Date() },
      },
      data: { status: "expired" },
    });
    if (result.count > 0) {
      console.info(`[Cron] Expired ${result.count} past-due subscriptions`);
    }
  } catch (err) {
    console.error("[Cron] expirePastDueSubscriptions failed:", err);
  }
}

async function markActiveSubscriptionsPastDue(): Promise<void> {
  try {
    const result = await prisma.subscription.updateMany({
      where: {
        status: "active",
        billingInterval: { not: "lifetime" },
        currentPeriodEnd: { lt: new Date() },
      },
      data: { status: "past_due" },
    });
    if (result.count > 0) {
      console.info(`[Cron] Marked ${result.count} subscriptions as past_due`);
    }
  } catch (err) {
    console.error("[Cron] markActiveSubscriptionsPastDue failed:", err);
  }
}

async function resetMonthlyOrderCounters(): Promise<void> {
  try {
    const now = new Date();
    const firstOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const result = await prisma.subscription.updateMany({
      where: {
        billingCycleStart: { lt: firstOfMonth },
        // Both monthly AND yearly plans enforce a per-month order cap, so both
        // must have their counter reset each month. (lifetime is unlimited.)
        billingInterval: { in: ["monthly", "yearly"] },
        status: { in: ["active", "past_due"] },
      },
      data: {
        orderCount: 0,
        billingCycleStart: now,
      },
    });
    if (result.count > 0) {
      console.info(`[Cron] Reset monthly order counters for ${result.count} subscriptions`);
    }
  } catch (err) {
    console.error("[Cron] resetMonthlyOrderCounters failed:", err);
  }
}

// ── Payment reconciliation ──────────────────────────────────────────────────

/**
 * Safety net for payments that were initiated but whose webhook never arrived
 * (customer abandoned the gateway page, IPN lost, etc.) — without this they sit
 * `pending` forever and the order stays in limbo.
 *
 * For each stale transaction we re-query the gateway via the authenticated S2S
 * status inquiry (the same fallback the webhook uses) and settle it if the
 * gateway confirms payment. We only HARD-FAIL after a long TTL so a transient
 * gateway/network outage never wrongly fails a payment that actually succeeded.
 */
const RECONCILE_AFTER_MIN = 30; // start reconciling pendings older than this
const HARD_FAIL_AFTER_HRS = 24; // give up and mark failed past this age

async function reconcileStalePendingPayments(): Promise<void> {
  const reconcileCutoff = new Date(Date.now() - RECONCILE_AFTER_MIN * 60_000);
  const hardFailCutoff = new Date(Date.now() - HARD_FAIL_AFTER_HRS * 60 * 60_000);

  try {
    const stale = await prisma.paymentTransaction.findMany({
      where: {
        status: { in: ["pending", "processing"] },
        createdAt: { lt: reconcileCutoff },
      },
      select: { id: true, shopId: true, provider: true, transactionId: true, orderId: true, createdAt: true },
      take: 200,
    });

    if (stale.length === 0) return;

    let settled = 0;
    let failed = 0;

    for (const txn of stale) {
      try {
        let isSettled = false;

        // Only the gateway can tell us the real outcome; needs the gateway id.
        if (txn.transactionId) {
          const adapter = GatewayAdapterRegistry.get(txn.provider);
          const credentials = await resolveCredentials(txn.shopId, txn.provider);
          const status = await adapter.checkStatus(txn.transactionId, credentials);
          isSettled = status.isSettled;
        }

        if (isSettled) {
          await PaymentRepository.updateTransaction(txn.id, {
            status: "succeeded",
            processedAt: new Date(),
          });
          if (txn.orderId) {
            await prisma.order.updateMany({
              where: { id: txn.orderId },
              data: { paymentStatus: "paid" },
            });
          }
          settled++;
        } else if (txn.createdAt < hardFailCutoff) {
          await PaymentRepository.updateTransaction(txn.id, {
            status: "failed",
            errorMessage: `Expired: no gateway settlement within ${HARD_FAIL_AFTER_HRS}h`,
          });
          if (txn.orderId) {
            await prisma.order.updateMany({
              where: { id: txn.orderId, NOT: { paymentStatus: "paid" } },
              data: { paymentStatus: "failed" },
            });
          }
          failed++;
        }
        // Between RECONCILE_AFTER_MIN and HARD_FAIL_AFTER_HRS with no settlement:
        // leave pending and retry on the next run.
      } catch (err) {
        // Transient (gateway/network/credentials) — leave for the next run unless
        // the transaction is ancient, in which case fail it so it doesn't linger.
        if (txn.createdAt < hardFailCutoff) {
          await PaymentRepository.updateTransaction(txn.id, {
            status: "failed",
            errorMessage: `Expired: unreconcilable after ${HARD_FAIL_AFTER_HRS}h`,
          }).catch(() => {});
          failed++;
        } else {
          console.error(`[Cron] reconcile payment ${txn.id} failed (will retry):`, err);
        }
      }
    }

    if (settled > 0 || failed > 0) {
      console.info(`[Cron] Payment reconciliation: ${settled} settled, ${failed} expired (of ${stale.length} stale)`);
    }
  } catch (err) {
    console.error("[Cron] reconcileStalePendingPayments failed:", err);
  }
}

// ── Order auto-completion ───────────────────────────────────────────────────

/**
 * Safety net for the customer-confirmed delivery flow: if a customer never taps
 * "Order received" after the shop dispatched it, auto-mark the order delivered
 * once it's been on the way long enough. Keeps orders from lingering forever in
 * "dispatched" and unlocks the review prompt.
 */
const AUTO_COMPLETE_AFTER_HRS = 12;

async function autoCompleteDispatchedOrders(): Promise<void> {
  const cutoff = new Date(Date.now() - AUTO_COMPLETE_AFTER_HRS * 60 * 60_000);

  try {
    const stale = await prisma.order.findMany({
      where:  { status: "dispatched", updatedAt: { lt: cutoff } },
      select: { id: true, shopId: true, customerId: true, totalAmount: true },
    });

    if (stale.length === 0) return;

    let completed = 0;
    for (const order of stale) {
      try {
        await prisma.$transaction(async (tx) => {
          await tx.order.update({
            where: { id: order.id },
            data:  { status: "delivered" },
          });

          // Award loyalty points just like the owner/customer delivery paths.
          if (order.customerId) {
            await LoyaltyService.awardPointsForOrder(tx, {
              shopId:     order.shopId,
              customerId: order.customerId,
              orderId:    order.id,
              orderTotal: Number(order.totalAmount),
            });
          }

          await tx.notification.create({
            data: {
              shopId:        order.shopId,
              title:         "Order Auto-Completed",
              message:       `Order #${order.id.slice(-6).toUpperCase()} was automatically marked delivered after ${AUTO_COMPLETE_AFTER_HRS}h on the way.`,
              type:          "info",
              referenceId:   order.id,
              referenceType: "order",
            },
          });
        });

        broadcastShopEvent(order.shopId, "order:updated", { orderId: order.id, status: "delivered" }).catch(() => {});

        if (order.customerId) {
          customerNotificationsService.sendOrderStatusToCustomer(order.shopId, order.customerId, order.id, "delivered");
        }
        completed++;
      } catch (err) {
        console.error(`[Cron] auto-complete order ${order.id} failed:`, err);
      }
    }

    if (completed > 0) {
      console.info(`[Cron] Auto-completed ${completed} dispatched orders`);
    }
  } catch (err) {
    console.error("[Cron] autoCompleteDispatchedOrders failed:", err);
  }
}

type CronTask = { name: string; schedule: string; handler: () => Promise<void> };

const tasks: CronTask[] = [
  { name: "purge-notifications",            schedule: "0 3 * * *",    handler: purgeOldNotifications },
  { name: "clean-stale-reservations",       schedule: "0 4 * * *",    handler: cleanStaleReservations },
  { name: "expire-old-invites",             schedule: "30 3 * * *",   handler: expireOldInvites },
  { name: "sync-inventory-alerts",          schedule: "*/30 * * * *", handler: syncAllInventoryAlerts },
  { name: "auto-reject-stale-orders",       schedule: "* * * * *",    handler: autoRejectStaleOrders },
  { name: "auto-complete-dispatched-orders", schedule: "0 * * * *",   handler: autoCompleteDispatchedOrders },
  { name: "archive-old-orders",             schedule: "0 2 * * 0",    handler: archiveOldOrders },
  { name: "cleanup-abandoned-carts",        schedule: "0 4 * * *",    handler: cleanupAbandonedCarts },
  { name: "rotate-auth-audit-log",          schedule: "0 3 * * 1",    handler: rotateAuthAuditLog },
  { name: "deactivate-past-banners",        schedule: "0 5 * * *",    handler: deactivatePastBanners },
  { name: "cleanup-resolved-alerts",        schedule: "0 4 * * 1",    handler: cleanupResolvedAlerts },
  { name: "release-stale-reserved-tables",  schedule: "*/15 * * * *", handler: releaseStaleReservedTables },
  // Subscription lifecycle
  { name: "mark-active-subscriptions-past-due", schedule: "0 1 * * *", handler: markActiveSubscriptionsPastDue },
  { name: "expire-past-due-subscriptions",      schedule: "0 2 * * *", handler: expirePastDueSubscriptions },
  { name: "reset-monthly-order-counters",        schedule: "0 0 1 * *", handler: resetMonthlyOrderCounters },
  // Payment reconciliation
  { name: "reconcile-stale-pending-payments",   schedule: "0 * * * *", handler: reconcileStalePendingPayments },
];

interface CronModule {
  validate(expression: string): boolean;
  schedule(expression: string, func: () => void): unknown;
}

export const CronService = {
  async init(): Promise<void> {
    try {
      const cronModuleId = "node-cron";
      const cron = await import(/* webpackIgnore: true */ cronModuleId).catch(() => null) as CronModule | null;

      if (!cron) {
        console.warn("[Cron] ⚠ node-cron not installed — scheduled tasks disabled");
        return;
      }

      for (const task of tasks) {
        if (!cron.validate(task.schedule)) {
          console.error(`[Cron] Invalid schedule for "${task.name}": ${task.schedule}`);
          continue;
        }

        cron.schedule(task.schedule, () => {
          console.info(`[Cron] Running "${task.name}"...`);
          task.handler().catch((err: unknown) => {
            console.error(`[Cron] Task "${task.name}" failed:`, err);
          });
        });

        console.info(`[Cron] ✓ Scheduled "${task.name}" — ${task.schedule}`);
      }

      console.info(`[Cron] ✓ ${tasks.length} cron jobs registered`);
    } catch {
      console.warn("[Cron] ⚠ Cron initialization failed — scheduled tasks disabled");
    }
  },

  async runTask(name: string): Promise<{ ran: boolean; error?: string }> {
    const task = tasks.find((t) => t.name === name);
    if (!task) return { ran: false, error: `Task "${name}" not found` };

    try {
      await task.handler();
      return { ran: true };
    } catch (err) {
      return { ran: false, error: err instanceof Error ? err.message : String(err) };
    }
  },

  listTasks(): { name: string; schedule: string }[] {
    return tasks.map(({ name, schedule }) => ({ name, schedule }));
  },
};
