import { prisma } from "../../config/prisma.js";

export interface ActivityEvent {
  id: string;
  type: "order" | "auth" | "menu" | "settings";
  action: string;
  label: string;
  metadata?: Record<string, unknown>;
  createdAt: string;
}

const ORDER_STATUS_LABELS: Record<string, string> = {
  new:        "New order received",
  accepted:   "Order accepted",
  preparing:  "Order moved to preparing",
  ready:      "Order marked as ready",
  dispatched: "Order dispatched",
  delivered:  "Order delivered",
  cancelled:  "Order cancelled",
};

const AUTH_ACTION_LABELS: Record<string, string> = {
  "login.success":              "Signed in",
  "login.failed":               "Failed sign-in attempt",
  "logout":                     "Signed out",
  "shop.order_intake.updated":  "Order intake setting changed",
  "shop.profile.updated":       "Shop profile updated",
};

export async function getActivityLog(shopId: string, limit = 30): Promise<ActivityEvent[]> {
  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000); // last 30 days

  const [recentOrders, authLogs, deletedItems, restoredItems] = await Promise.all([
    prisma.order.findMany({
      where:   { shopId, createdAt: { gte: since } },
      select:  { id: true, status: true, createdAt: true, updatedAt: true },
      orderBy: { createdAt: "desc" },
      take:    20,
    }),
    prisma.authAuditLog.findMany({
      where:   { shopId, createdAt: { gte: since } },
      orderBy: { createdAt: "desc" },
      take:    20,
    }),
    prisma.menuItem.findMany({
      where:   { shopId, deletedAt: { not: null, gte: since } },
      select:  { id: true, name: true, deletedAt: true },
      orderBy: { deletedAt: "desc" },
      take:    10,
    }),
    prisma.menuItem.findMany({
      where:   { shopId, deletedAt: null, updatedAt: { gte: since } },
      select:  { id: true, name: true, createdAt: true, updatedAt: true },
      orderBy: { updatedAt: "desc" },
      take:    10,
    }),
  ]);

  const events: ActivityEvent[] = [];

  for (const order of recentOrders) {
    events.push({
      id:        `order-${order.id}`,
      type:      "order",
      action:    order.status,
      label:     `${ORDER_STATUS_LABELS[order.status] ?? order.status} — #${order.id.slice(0, 8).toUpperCase()}`,
      metadata:  { orderId: order.id, status: order.status },
      createdAt: order.createdAt.toISOString(),
    });
  }

  for (const log of authLogs) {
    events.push({
      id:        `auth-${log.id}`,
      type:      "auth",
      action:    log.action,
      label:     AUTH_ACTION_LABELS[log.action] ?? log.action,
      metadata:  { ipAddress: log.ipAddress, userAgent: log.userAgent },
      createdAt: log.createdAt.toISOString(),
    });
  }

  for (const item of deletedItems) {
    if (!item.deletedAt) continue;
    events.push({
      id:        `menu-del-${item.id}`,
      type:      "menu",
      action:    "menu_item.deleted",
      label:     `Menu item removed: ${item.name}`,
      metadata:  { menuItemId: item.id, name: item.name },
      createdAt: item.deletedAt.toISOString(),
    });
  }

  for (const item of restoredItems) {
    const isNew = Math.abs(item.createdAt.getTime() - item.updatedAt.getTime()) < 5000;
    events.push({
      id:        `menu-${isNew ? "new" : "upd"}-${item.id}`,
      type:      "menu",
      action:    isNew ? "menu_item.created" : "menu_item.updated",
      label:     isNew ? `Menu item added: ${item.name}` : `Menu item updated: ${item.name}`,
      metadata:  { menuItemId: item.id, name: item.name },
      createdAt: item.updatedAt.toISOString(),
    });
  }

  return events
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, limit);
}
