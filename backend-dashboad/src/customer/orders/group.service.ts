// src/customer/orders/group.service.ts

import { prisma } from "../../config/prisma.js";
import { AppError } from "../../utils/AppError.js";

class GroupOrderService {
  async createGroupOrder(customerId: string) {
    return prisma.groupOrder.create({
      data: { customerId },
    });
  }

  async getOrCreateActiveGroupOrder(customerId: string) {
    let group = await prisma.groupOrder.findFirst({
      where: { customerId, status: "active" },
      include: {
        orders: {
          include: {
            items: true,
            shop: { select: { profile: { select: { shopName: true, logoUrl: true, slug: true } } } },
          },
        },
      },
    });

    if (!group) {
      group = await prisma.groupOrder.create({
        data: { customerId },
        include: {
          orders: {
            include: {
              items: true,
              shop: { select: { profile: { select: { shopName: true, logoUrl: true, slug: true } } } },
            },
          },
        },
      });
    }

    return group;
  }

  async getActiveGroupOrder(customerId: string) {
    return prisma.groupOrder.findFirst({
      where: { customerId, status: "active" },
      include: {
        orders: {
          include: {
            items: true,
            shop: { select: { profile: { select: { shopName: true, logoUrl: true, slug: true } } } },
          },
        },
      },
    });
  }

  async completeGroupOrder(groupOrderId: string, customerId: string) {
    const group = await prisma.groupOrder.findFirst({
      where: { id: groupOrderId, customerId },
    });
    if (!group) throw new AppError("Group order not found", 404);

    return prisma.groupOrder.update({
      where: { id: groupOrderId },
      data: { status: "completed" },
    });
  }

  async linkOrderToActiveGroup(customerId: string, orderId: string) {
    const active = await prisma.groupOrder.findFirst({
      where: { customerId, status: "active" },
    });

    if (!active) return null;

    // Ownership guard: only the customer's own order may be linked into their
    // group. updateMany scopes by customerId so a foreign order can never be
    // moved into the tab (single-owner "tab" semantics).
    const result = await prisma.order.updateMany({
      where: { id: orderId, customerId },
      data: { groupOrderId: active.id },
    });

    if (result.count === 0) return null;

    return prisma.order.findUnique({ where: { id: orderId } });
  }

  async recalculateGroupTotal(groupOrderId: string, customerId?: string) {
    // When a customerId is supplied, verify the group belongs to them before
    // mutating its total. Internal callers that already proved ownership (e.g.
    // right after linkOrderToActiveGroup) may omit it.
    if (customerId) {
      const group = await prisma.groupOrder.findFirst({
        where: { id: groupOrderId, customerId },
        select: { id: true },
      });
      if (!group) throw new AppError("Group order not found", 404);
    }

    const orders = await prisma.order.findMany({
      where: { groupOrderId },
      select: { totalAmount: true },
    });

    const totalAmount = orders.reduce((sum, o) => sum + Number(o.totalAmount), 0);

    return prisma.groupOrder.update({
      where: { id: groupOrderId },
      data: { totalAmount },
    });
  }
}

export default new GroupOrderService();
