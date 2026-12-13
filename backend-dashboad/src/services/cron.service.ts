import { matchesSettlement } from "../features/payments/settlement.js";
import { prisma } from "../config/prisma.js";
import { runMediaGc } from "../jobs/mediaGc.js";
import { runAccountDeletionRetry } from "../jobs/accountDeletionRetry.js";
import { syncInventoryAlertNotifications } from "../features/inventory/inventory.service.js";
import { emitOrderStatus } from "../core/realtime/orderEmitter.js";
import { emitNewNotification } from "../core/realtime/notificationEmitter.js";
import { maintenanceQueue } from "../queues/queues.js";
import customerNotificationsService from "../customer/notifications/notifications.service.js";
import { PaymentRepository } from "../features/payments/payment.repository.js";
import { GatewayAdapterRegistry, resolveCredentials } from "../features/payments/gateway.adapter.js";
import { LoyaltyService } from "../features/shop/loyalty.service.js";
import { logger } from "../lib/logger.js";

const log = logger.child({ module: "cron" });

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
      log.info({ count }, "Purged old notifications");
    }
  } catch (err) {
    log.error({ err }, "purgeOldNotifications failed");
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

    log.info({ count: staleOrders.length }, "Found stale orders — releasing reservations");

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
    log.error({ err }, "cleanStaleReservations failed");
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
      log.info({ count }, "Expired old invites");
    }
  } catch (err) {
    log.error({ err }, "expireOldInvites failed");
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
      log.info({ shopCount: shops.length }, "Synced inventory alerts");
    }
  } catch (err) {
    log.error({ err }, "syncAllInventoryAlerts failed");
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

            // Fetch reservation movements BEFORE updating their type so we can
            // decrement reservedStock — skipping this step causes stock drift.
            const reservations = await tx.inventoryMovement.findMany({
              where: {
                shopId: shop.id,
                referenceId: order.id,
                referenceType: "order",
                type: "reservation",
              },
              select: { id: true, itemId: true, quantity: true },
            });

            if (reservations.length > 0) {
              // Decrement reservedStock on every affected ingredient
              for (const mov of reservations) {
                await tx.inventoryItem.update({
                  where: { id: mov.itemId },
                  data: {
                    reservedStock: {
                      decrement: Math.abs(Number(mov.quantity)),
                    },
                  },
                });
              }

              await tx.inventoryMovement.updateMany({
                where: { id: { in: reservations.map((m) => m.id) } },
                data: {
                  type: "reservation_release",
                  notes: `Auto-released: order timed out after ${timeoutMinutes} minutes`,
                },
              });
            }

            await tx.notification.create({
              data: {
                shopId: shop.id,
                title: `Order #${order.id.slice(-6).toUpperCase()} Auto-Rejected`,
                message: `Order was automatically cancelled after ${timeoutMinutes} minutes without being accepted.`,
                type: "warning",
                referenceId: order.id,
                referenceType: "order",
                deepLink: `/dashboard/orders`,
              },
            });
          });

          emitOrderStatus(shop.id, order.customerId, { id: order.id, status: "cancelled" });
          try {
            emitNewNotification(shop.id, null, {
              id: order.id,
              title: `Order #${order.id.slice(-6).toUpperCase()} Auto-Rejected`,
              message: `Order was automatically cancelled after ${timeoutMinutes} minutes without being accepted.`,
              type: "warning",
              referenceId: order.id,
              referenceType: "order",
              deepLink: `/dashboard/orders`,
              readAt: null,
              createdAt: new Date().toISOString(),
            });
          } catch { /* non-fatal */ }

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
          log.error({ err, orderId: order.id }, "Failed to auto-reject order");
        }
      }
    }

    if (totalCancelled > 0) {
      log.info({ count: totalCancelled }, "Auto-rejected stale orders");
    }
  } catch (err) {
    log.error({ err }, "autoRejectStaleOrders failed");
  }
}

async function archiveOldOrders(): Promise<void> {
  // Soft-delete orders older than 90 days.
  // Financial records (PaymentTransaction, OrderItem, Review) are NEVER hard-deleted —
  // FBR tax regulations require 5-year retention. The deletedAt timestamp hides them
  // from active queries while preserving the data for audits and disputes.
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - 90);

  try {
    const batchSize = 500;
    let archivedCount = 0;
    let purgedNotifications = 0;

    // eslint-disable-next-line no-constant-condition
    while (true) {
      const batch = await prisma.order.findMany({
        where: {
          status:    { in: ["delivered", "cancelled"] },
          updatedAt: { lt: cutoff },
          deletedAt: null,
        },
        select: { id: true },
        take:   batchSize,
      });

      if (batch.length === 0) break;

      const ids = batch.map((o) => o.id);

      await prisma.$transaction(async (tx) => {
        // Soft-delete the orders (all relations remain intact)
        await tx.order.updateMany({
          where: { id: { in: ids } },
          data:  { deletedAt: new Date() },
        });

        // Purge order-linked notifications (these are display-only; safe to delete)
        const { count } = await tx.notification.deleteMany({
          where: { referenceId: { in: ids }, referenceType: "order" },
        });
        purgedNotifications += count;
      });

      archivedCount += ids.length;
    }

    if (archivedCount > 0) {
      log.info({ archivedCount, purgedNotifications }, "Soft-archived old orders");
    }
  } catch (err) {
    log.error({ err }, "archiveOldOrders failed");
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

    log.info({ count: oldCarts.length }, "Cleaned up abandoned carts");
  } catch (err) {
    log.error({ err }, "cleanupAbandonedCarts failed");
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
      log.info({ count }, "Rotated old auth audit log entries");
    }
  } catch (err) {
    log.error({ err }, "rotateAuthAuditLog failed");
  }
}

async function purgeExpiredAdminSessions(): Promise<void> {
  await prisma.adminSession.deleteMany({ where: { expiresAt: { lte: new Date() } } });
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
      log.info({ count }, "Deactivated past-due banners");
    }
  } catch (err) {
    log.error({ err }, "deactivatePastBanners failed");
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
      log.info({ count }, "Cleaned up resolved alerts");
    }
  } catch (err) {
    log.error({ err }, "cleanupResolvedAlerts failed");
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

    // Table status changed — no socket.io equivalent needed for cron background task

    log.info({ count: staleTables.length }, "Released stale reserved tables");
  } catch (err) {
    log.error({ err }, "releaseStaleReservedTables failed");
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
      log.info({ count: result.count }, "Expired past-due subscriptions");
    }
  } catch (err) {
    log.error({ err }, "expirePastDueSubscriptions failed");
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
      log.info({ count: result.count }, "Marked subscriptions as past_due");
    }
  } catch (err) {
    log.error({ err }, "markActiveSubscriptionsPastDue failed");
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
      log.info({ count: result.count }, "Reset monthly order counters");
    }
  } catch (err) {
    log.error({ err }, "resetMonthlyOrderCounters failed");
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
      select: { id: true, shopId: true, provider: true, transactionId: true, orderId: true, createdAt: true, amount: true, currency: true },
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
          isSettled = status.isSettled && matchesSettlement(txn, status.gatewayData);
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
          log.error({ err, txnId: txn.id }, "Reconcile payment failed (will retry)");
        }
      }
    }

    if (settled > 0 || failed > 0) {
      log.info({ settled, failed, total: stale.length }, "Payment reconciliation complete");
    }
  } catch (err) {
    log.error({ err }, "reconcileStalePendingPayments failed");
  }
}

// ── Subscription expiry warnings ───────────────────────────────────────────

async function warnExpiringSubscriptions(): Promise<void> {
  const now = new Date();

  // Warn at 3 days and 1 day remaining — de-duplicate using a notification
  // referenceId convention so repeated cron runs don't spam the shop.
  const WARN_WINDOWS = [
    { days: 3, suffix: "3d" },
    { days: 1, suffix: "1d" },
  ];

  try {
    for (const window of WARN_WINDOWS) {
      const windowStart = new Date(now.getTime() + (window.days - 1) * 86_400_000);
      const windowEnd   = new Date(now.getTime() + window.days * 86_400_000);

      const expiring = await prisma.subscription.findMany({
        where: {
          status: "active",
          billingInterval: { not: "lifetime" },
          currentPeriodEnd: { gte: windowStart, lt: windowEnd },
        },
        select: {
          id: true,
          shopId: true,
          currentPeriodEnd: true,
        },
      });

      for (const sub of expiring) {
        const refId = `sub-expiry-${sub.id}-${window.suffix}`;

        // Skip if we already sent this exact warning
        const already = await prisma.notification.findFirst({
          where: { shopId: sub.shopId, referenceId: refId, referenceType: "subscription" },
          select: { id: true },
        });
        if (already) continue;

        const daysLeft = window.days;
        const title   = daysLeft === 1 ? "⚠️ Subscription expires tomorrow!" : `⚠️ Subscription expires in ${daysLeft} days`;
        if (!sub.currentPeriodEnd) continue;
        const message = `Your OrderSlice subscription ends on ${sub.currentPeriodEnd.toLocaleDateString("en-PK")}. Renew now to avoid interruption.`;

        const created = await prisma.notification.create({
          data: {
            shopId:        sub.shopId,
            title,
            message,
            type:          daysLeft === 1 ? "error" : "warning",
            referenceId:   refId,
            referenceType: "subscription",
            deepLink:      "/dashboard/settings/billing",
          },
        });

        try {
          emitNewNotification(sub.shopId, null, {
            id:            created.id,
            title,
            message,
            type:          daysLeft === 1 ? "error" : "warning",
            referenceId:   refId,
            referenceType: "subscription",
            deepLink:      "/dashboard/settings/billing",
            readAt:        null,
            createdAt:     created.createdAt.toISOString(),
          });
        } catch { /* non-fatal */ }
      }
    }
  } catch (err) {
    log.error({ err }, "warnExpiringSubscriptions failed");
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
              deepLink:      `/dashboard/orders`,
            },
          });
        });

        emitOrderStatus(order.shopId, order.customerId, { id: order.id, status: "delivered" });
        try {
          emitNewNotification(order.shopId, null, {
            id: order.id,
            title: "Order Auto-Completed",
            message: `Order #${order.id.slice(-6).toUpperCase()} was automatically marked delivered after ${AUTO_COMPLETE_AFTER_HRS}h on the way.`,
            type: "info",
            referenceId: order.id,
            referenceType: "order",
            deepLink: `/dashboard/orders`,
            readAt: null,
            createdAt: new Date().toISOString(),
          });
        } catch { /* non-fatal */ }

        if (order.customerId) {
          customerNotificationsService.sendOrderStatusToCustomer(order.shopId, order.customerId, order.id, "delivered");
        }
        completed++;
      } catch (err) {
        log.error({ err, orderId: order.id }, "Auto-complete order failed");
      }
    }

    if (completed > 0) {
      log.info({ count: completed }, "Auto-completed dispatched orders");
    }
  } catch (err) {
    log.error({ err }, "autoCompleteDispatchedOrders failed");
  }
}

type CronTask = { name: string; schedule: string; timezone?: string; handler: () => Promise<unknown> };

const tasks: CronTask[] = [
  { name: "media-gc", schedule: "0 3 * * *", timezone: "Asia/Karachi", handler: runMediaGc },
  // Finishes deletions interrupted after `pending_deletion` (crash, Supabase error).
  { name: "finish-pending-account-deletions", schedule: "*/15 * * * *", handler: runAccountDeletionRetry },
  { name: "purge-notifications",            schedule: "0 3 * * *",    handler: purgeOldNotifications },
  { name: "clean-stale-reservations",       schedule: "0 4 * * *",    handler: cleanStaleReservations },
  { name: "expire-old-invites",             schedule: "30 3 * * *",   handler: expireOldInvites },
  { name: "sync-inventory-alerts",          schedule: "*/30 * * * *", handler: syncAllInventoryAlerts },
  { name: "auto-reject-stale-orders",       schedule: "* * * * *",    handler: autoRejectStaleOrders },
  { name: "auto-complete-dispatched-orders", schedule: "0 * * * *",   handler: autoCompleteDispatchedOrders },
  { name: "archive-old-orders",             schedule: "0 2 * * 0",    handler: archiveOldOrders },
  { name: "cleanup-abandoned-carts",        schedule: "0 4 * * *",    handler: cleanupAbandonedCarts },
  { name: "rotate-auth-audit-log",          schedule: "0 3 * * 1",    handler: rotateAuthAuditLog },
  { name: "purge-expired-admin-sessions",   schedule: "17 3 * * *",   handler: purgeExpiredAdminSessions },
  { name: "deactivate-past-banners",        schedule: "0 5 * * *",    handler: deactivatePastBanners },
  { name: "cleanup-resolved-alerts",        schedule: "0 4 * * 1",    handler: cleanupResolvedAlerts },
  { name: "release-stale-reserved-tables",  schedule: "*/15 * * * *", handler: releaseStaleReservedTables },
  // Subscription lifecycle
  { name: "mark-active-subscriptions-past-due", schedule: "0 1 * * *", handler: markActiveSubscriptionsPastDue },
  { name: "expire-past-due-subscriptions",      schedule: "0 2 * * *", handler: expirePastDueSubscriptions },
  { name: "reset-monthly-order-counters",        schedule: "0 0 1 * *", handler: resetMonthlyOrderCounters },
  { name: "warn-expiring-subscriptions",         schedule: "0 9 * * *", handler: warnExpiringSubscriptions },
  // Payment reconciliation
  { name: "reconcile-stale-pending-payments",   schedule: "0 * * * *", handler: reconcileStalePendingPayments },
];

interface CronModule {
  validate(expression: string): boolean;
  schedule(expression: string, func: () => void, options?: { timezone: string }): unknown;
}

export const CronService = {
  async init(): Promise<void> {
    try {
      const cronModuleId = "node-cron";
      const cron = await import(/* webpackIgnore: true */ cronModuleId).catch(() => null) as CronModule | null;

      if (!cron) {
        log.warn("node-cron not installed — scheduled tasks disabled");
        return;
      }

      for (const task of tasks) {
        if (!cron.validate(task.schedule)) {
          log.error({ name: task.name, schedule: task.schedule }, "Invalid cron schedule");
          continue;
        }

        cron.schedule(task.schedule, () => {
          log.info({ task: task.name }, "Running cron task");
          task.handler().catch((err: unknown) => {
            log.error({ err, task: task.name }, "Cron task failed");
          });
        }, task.timezone ? { timezone: task.timezone } : undefined);
      }

      log.info({ count: tasks.length }, "Cron jobs registered");
    } catch {
      log.warn("Cron initialization failed — scheduled tasks disabled");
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

// Exported for unit testing only — not part of the public API.
export { autoRejectStaleOrders, archiveOldOrders };
