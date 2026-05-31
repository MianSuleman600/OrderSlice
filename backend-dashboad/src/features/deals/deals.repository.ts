import type { Prisma } from "../../../generated/prisma/client.js";
import { prisma } from "../../config/prisma.js";

const dealInclude = {
  items: {
    include: {
      menuItem: { select: { id: true, name: true, sellingPrice: true, imageUrl: true } },
      variant: { select: { id: true, sizeName: true, sellingPrice: true } },
    },
  },
} as const;

export const DealsRepository = {
  async findManyByShop(shopId: string) {
    return prisma.deal.findMany({
      where: { shopId },
      include: dealInclude,
      orderBy: { createdAt: "desc" },
    });
  },

  async findById(dealId: string) {
    return prisma.deal.findUnique({
      where: { id: dealId },
      include: dealInclude,
    });
  },

  async findByIdAndShop(dealId: string, shopId: string) {
    return prisma.deal.findFirst({
      where: { id: dealId, shopId },
      include: dealInclude,
    });
  },

  async create(shopId: string, data: Omit<Prisma.DealCreateInput, 'shop'>) {
    return prisma.deal.create({
      data: { ...data, shop: { connect: { id: shopId } } },
      include: dealInclude,
    });
  },

  async update(dealId: string, data: Prisma.DealUpdateInput) {
    return prisma.deal.update({
      where: { id: dealId },
      data,
      include: dealInclude,
    });
  },

  async delete(dealId: string) {
    return prisma.deal.delete({ where: { id: dealId } });
  },

  async deleteItemsByDeal(dealId: string) {
    return prisma.dealItem.deleteMany({ where: { dealId } });
  },
};