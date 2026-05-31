import { prisma } from "../config/prisma.js";
import { broadcastShopEvent } from "../core/realtime/shopBroadcast.js";
import customerNotificationsService from "../customer/notifications/notifications.service.js";

export async function processOrderAutoCancel(
  shopId: string,
  orderId: string,
  timeoutMinutes: number,
): Promise<void> {
  try {
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      select: { id: true, status: true, shopId: true, customerId: true },
    });

    if (!order || order.status !== "new") return;

    await prisma.$transaction(async (tx) => {
      await tx.order.update({
        where: { id: orderId },
        data: { status: "cancelled" },
      });

      await tx.inventoryMovement.updateMany({
        where: {
          shopId,
          referenceId: orderId,
          referenceType: "order",
          type: "reservation",
        },
        data: {
          type: "reservation_release",
          notes: `Auto-released: order timed out after ${timeoutMinutes} minutes`,
        },
      });

      await tx.inventoryMovement.updateMany({
        where: {
          shopId,
          referenceId: orderId,
          referenceType: "order",
          type: "reservation_release",
        },
        data: {
          notes: `Auto-released: order timed out after ${timeoutMinutes} minutes`,
        },
      });

      await tx.notification.create({
        data: {
          shopId,
          title: `Order #${orderId.slice(-6).toUpperCase()} Auto-Cancelled`,
          message: `Order was automatically cancelled after ${timeoutMinutes} minutes without being accepted.`,
          type: "warning",
          referenceId: orderId,
          referenceType: "order",
        },
      });
    });

    await broadcastShopEvent(shopId, "order:status_changed", {
      orderId,
      previousStatus: "new",
      newStatus: "cancelled",
      reason: "auto_timeout",
    });

    if (order.customerId) {
      customerNotificationsService.sendOrderStatusToCustomer(
        shopId,
        order.customerId,
        orderId,
        "cancelled",
        `Your order #${orderId.slice(-6).toUpperCase()} was automatically cancelled after ${timeoutMinutes} minutes without being accepted by the shop.`,
      );
    }
  } catch (err) {
    console.error(`[Worker:order] Failed to auto-cancel order ${orderId}:`, err);
  }
}

export async function processInventoryAlertSync(shopId: string): Promise<void> {
  try {
    const { syncInventoryAlertNotifications } = await import(
      "../features/inventory/inventory.service.js"
    );
    await syncInventoryAlertNotifications(shopId);
  } catch (err) {
    console.error(`[Worker:inventory] Alert sync failed for shop ${shopId}:`, err);
  }
}
