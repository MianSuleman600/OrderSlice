// src/admin/reports/reports.repository.ts
//
// Data-access layer for admin platform-level reports.

import { prisma } from "../../config/prisma.js";

export const AdminReportsRepository = {
  async countShops() {
    return prisma.shop.count();
  },

  async countLeads() {
    return prisma.lead.count();
  },

  async countOrders() {
    return prisma.order.count();
  },

  async countDeliveredOrders() {
    return prisma.order.count({ where: { status: "delivered" } });
  },

  async findShopsWithOwners() {
    return prisma.shop.findMany({
      include: {
        profile: { select: { shopName: true } },
        owner:   { include: { user: { select: { email: true } } } },
      },
      orderBy: { createdAt: "desc" },
    });
  },

  async findAllLeads() {
    return prisma.lead.findMany({ orderBy: { createdAt: "desc" } });
  },

  async findOrdersWithShopAndCustomer() {
    return prisma.order.findMany({
      include: {
        shop:     { include: { profile: { select: { shopName: true } } } },
        customer: { include: { profile: true } },
      },
      orderBy: { createdAt: "desc" },
    });
  },

  async findDeliveredOrdersWithItems() {
    return prisma.order.findMany({
      where:   { status: "delivered" },
      include: {
        shop:  { include: { profile: { select: { shopName: true } } } },
        items: { select: { quantity: true, baseUnitPrice: true, unitCommissionAmount: true } },
      },
      orderBy: { createdAt: "desc" },
    });
  },
};
