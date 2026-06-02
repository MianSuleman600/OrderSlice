// src/admin/alerts/alerts.service.ts
//
// Business logic layer — delegates DB access to the repository.

import { Prisma } from "../../../generated/prisma/client.js";
import { AdminAlertsRepository } from "./alerts.repository.js";
import type { AdminAlertsQueryDTO } from "./alerts.schema.js";

const STUCK_ORDER_WINDOW_MINUTES = 45;
const PAUSED_ORDER_ALERT_WINDOW_HOURS = 4;

type AlertSeed = {
  type: "stuck_order" | "low_stock" | "orders_paused";
  severity: "medium" | "high";
  shopId: string;
  title: string;
  message: string;
  sourceRefType: string;
  sourceRefId: string;
  metadata?: Prisma.InputJsonValue;
};

type AlertState = AdminAlertsQueryDTO["state"];

type AlertRow = {
  id: string;
  type: "stuck_order" | "low_stock" | "orders_paused";
  severity: "medium" | "high";
  status: "open" | "acknowledged" | "resolved";
  title: string;
  message: string;
  sourceRefId: string | null;
  sourceRefType: string | null;
  firstTriggeredAt: Date;
  lastTriggeredAt: Date;
  acknowledgedAt: Date | null;
  resolvedAt: Date | null;
  shopId: string;
  Shop: { profile: { shopName: string | null } | null };
};

function buildAlertKey(alert: Pick<AlertSeed, "type" | "shopId" | "sourceRefType" | "sourceRefId">) {
  return [alert.type, alert.shopId, alert.sourceRefType, alert.sourceRefId].join(":");
}

function resolveAlertHref(alert: {
  type: "stuck_order" | "low_stock" | "orders_paused";
  sourceRefId: string | null;
  shopName: string;
}) {
  if (alert.type === "stuck_order" && alert.sourceRefId) {
    return `/orders?search=${encodeURIComponent(alert.sourceRefId)}`;
  }

  return `/shops?search=${encodeURIComponent(alert.shopName)}`;
}

class AdminAlertsService {
  async syncAlerts() {
    const now = new Date();
    const stuckBefore = new Date(now.getTime() - STUCK_ORDER_WINDOW_MINUTES * 60 * 1000);
    const pausedBefore = new Date(now.getTime() - PAUSED_ORDER_ALERT_WINDOW_HOURS * 60 * 60 * 1000);

    const [stuckOrders, inventoryNotifications, pausedShops, existingAlerts] = await Promise.all([
      AdminAlertsRepository.findStuckOrders(stuckBefore),
      AdminAlertsRepository.findInventoryNotifications(),
      AdminAlertsRepository.findPausedShops(pausedBefore),
      AdminAlertsRepository.findOpenAlerts(),
    ]);

    const seeds: AlertSeed[] = [
      ...stuckOrders.map((order) => ({
        type: "stuck_order" as const,
        severity: "high" as const,
        shopId: order.shopId,
        title: "Order appears stuck",
        message: `Order ${order.id} has been ${order.status} since ${order.createdAt.toISOString()}.`,
        sourceRefType: "order",
        sourceRefId: order.id,
        metadata: {
          orderStatus: order.status,
          shopName: order.shop.profile?.shopName ?? "Unnamed shop",
        } as Prisma.InputJsonValue,
      })),
      ...inventoryNotifications
        .filter((notification): notification is typeof notification & { shopId: string } =>
          notification.shopId !== null,
        )
        .map((notification) => ({
          type: "low_stock" as const,
          severity: notification.type === "error" ? "high" as const : "medium" as const,
          shopId: notification.shopId,
          title: notification.title,
          message: notification.message,
          sourceRefType: "inventory_notification",
          sourceRefId: notification.id,
        })),
      ...pausedShops.map((shop) => ({
        type: "orders_paused" as const,
        severity: "medium" as const,
        shopId: shop.id,
        title: "Shop paused online orders",
        message: `${shop.profile?.shopName ?? "Unnamed shop"} has kept online orders paused for an extended period.`,
        sourceRefType: "shop",
        sourceRefId: shop.id,
        metadata: {
          shopName: shop.profile?.shopName ?? "Unnamed shop",
          ordersPausedAt: shop.ordersPausedAt?.toISOString() ?? null,
        } as Prisma.InputJsonValue,
      })),
    ];

    const nextByKey = new Map(seeds.map((seed) => [buildAlertKey(seed), seed]));
    const existingByKey = new Map(
      existingAlerts.map((alert) => [
        buildAlertKey({
          type: alert.type,
          shopId: alert.shopId,
          sourceRefType: alert.sourceRefType ?? "unknown",
          sourceRefId: alert.sourceRefId ?? alert.id,
        }),
        alert,
      ]),
    );

    const operations: Array<Promise<unknown>> = [];

    for (const seed of seeds) {
      const key = buildAlertKey(seed);
      const existing = existingByKey.get(key);

      if (!existing) {
        operations.push(
          AdminAlertsRepository.createAlert({
            id: crypto.randomUUID(),
            updatedAt: now,
            Shop: { connect: { id: seed.shopId } },
            type: seed.type,
            severity: seed.severity,
            title: seed.title,
            message: seed.message,
            sourceRefType: seed.sourceRefType,
            sourceRefId: seed.sourceRefId,
            ...(seed.metadata ? { metadata: seed.metadata } : {}),
            firstTriggeredAt: now,
            lastTriggeredAt: now,
          }),
        );
        continue;
      }

      operations.push(
        AdminAlertsRepository.updateAlert(existing.id, {
          title: seed.title,
          message: seed.message,
          severity: seed.severity,
          ...(seed.metadata ? { metadata: seed.metadata } : {}),
          lastTriggeredAt: now,
        }),
      );
    }

    for (const existing of existingAlerts) {
      const key = buildAlertKey({
        type: existing.type,
        shopId: existing.shopId,
        sourceRefType: existing.sourceRefType ?? "unknown",
        sourceRefId: existing.sourceRefId ?? existing.id,
      });

      if (!nextByKey.has(key)) {
        operations.push(
          AdminAlertsRepository.updateAlert(existing.id, {
            status: "resolved",
            resolvedAt: now,
          }),
        );
      }
    }

    if (operations.length > 0) {
      await Promise.all(operations);
    }
  }

  private buildWhereClause(state: AlertState): Prisma.AdminAlertWhereInput {
    if (state === "all") {
      return {};
    }
    if (state === "active") {
      return { status: { in: ["open", "acknowledged"] } };
    }
    return { status: state };
  }

  private async fetchAlerts(query: AdminAlertsQueryDTO) {
    const alerts = (await AdminAlertsRepository.findAlerts(
      this.buildWhereClause(query.state),
      query.limit,
    )) as AlertRow[];

    return alerts.map((alert) => {
      const shopName = alert.Shop.profile?.shopName ?? "Unnamed shop";
      return {
        id: alert.id,
        shopId: alert.shopId,
        shopName,
        type: alert.type,
        severity: alert.severity,
        status: alert.status,
        title: alert.title,
        message: alert.message,
        href: resolveAlertHref({
          type: alert.type,
          sourceRefId: alert.sourceRefId,
          shopName,
        }),
        sourceRefId: alert.sourceRefId,
        sourceRefType: alert.sourceRefType,
        firstTriggeredAt: alert.firstTriggeredAt.toISOString(),
        lastTriggeredAt: alert.lastTriggeredAt.toISOString(),
        acknowledgedAt: alert.acknowledgedAt?.toISOString() ?? null,
        resolvedAt: alert.resolvedAt?.toISOString() ?? null,
      };
    });
  }

  async listAlerts(query: AdminAlertsQueryDTO) {
    await this.syncAlerts();
    return this.fetchAlerts(query);
  }

  async listPriorityAlerts(limit = 10) {
    await this.syncAlerts();
    return this.fetchAlerts({ limit, state: "active" });
  }

  async acknowledgeAlert(alertId: string, userId?: string) {
    const updated = await AdminAlertsRepository.updateAlert(alertId, {
      status: "acknowledged",
      acknowledgedAt: new Date(),
      ...(userId ? { acknowledgedBy: { connect: { id: userId } } } : {}),
    });

    return { id: (updated as any).id, status: (updated as any).status };
  }

  async resolveAlert(alertId: string, userId?: string) {
    const current = await AdminAlertsRepository.findAlertById(alertId);
    const now = new Date();
    const updated = await AdminAlertsRepository.updateAlert(alertId, {
      status: "resolved",
      resolvedAt: now,
      acknowledgedAt: current?.acknowledgedAt ?? now,
      ...(userId ? { acknowledgedBy: { connect: { id: userId } } } : {}),
    });

    return { id: (updated as any).id, status: (updated as any).status };
  }
}

export default new AdminAlertsService();