import { prisma } from "../config/prisma.js";

export async function processNotificationCleanup(
  olderThanDays: number,
  shopId?: string,
): Promise<number> {
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - olderThanDays);

  const where: Record<string, unknown> = {
    readAt: { not: null, lt: cutoff },
  };
  if (shopId) where.shopId = shopId;

  const { count } = await prisma.notification.deleteMany({
    where: where as never,
  });

  if (count > 0) {
    console.info(`[Worker:maintenance] Purged ${count} old notifications`);
  }
  return count;
}

export async function processStaleReservationCleanup(): Promise<number> {
  const cutoff = new Date();
  cutoff.setHours(cutoff.getHours() - 24);

  const staleOrders = await prisma.order.findMany({
    where: {
      status: "new",
      createdAt: { lt: cutoff },
    },
    select: { id: true, shopId: true },
  });

  if (staleOrders.length === 0) return 0;

  for (const order of staleOrders) {
    await prisma.$transaction(async (tx) => {
      await tx.inventoryMovement.updateMany({
        where: {
          shopId: order.shopId,
          referenceId: order.id,
          referenceType: "order",
          type: "reservation",
        },
        data: {
          type: "reservation_release",
          notes: "Auto-released: stale reservation >24h",
        },
      });

      const items = await tx.inventoryItem.findMany({
        where: { shopId: order.shopId },
        select: { id: true, reservedStock: true },
      });

      for (const item of items) {
        const releasedQty = await tx.inventoryMovement.aggregate({
          where: {
            shopId: order.shopId,
            itemId: item.id,
            referenceId: order.id,
            type: "reservation_release",
          },
          _sum: { quantity: true },
        });

        if (releasedQty._sum.quantity) {
          const decrementQty = Math.abs(Number(releasedQty._sum.quantity));
          await tx.inventoryItem.update({
            where: { id: item.id },
            data: {
              reservedStock: { decrement: decrementQty },
            },
          });
        }
      }
    });
  }

  console.info(`[Worker:maintenance] Released reservations for ${staleOrders.length} stale orders`);
  return staleOrders.length;
}
