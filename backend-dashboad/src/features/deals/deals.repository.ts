import type { Prisma } from "../../../generated/prisma/client.js";
import { prisma } from "../../config/prisma.js";

export const dealInclude = {
  imageAsset: true,
  items: {
    include: {
      menuItem: { select: { id: true, name: true, sellingPrice: true, imageUrl: true, imageAsset: true } },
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

  async findByIdAndShop(dealId: string, shopId: string, tx: Prisma.TransactionClient = prisma) {
    return tx.deal.findFirst({
      where: { id: dealId, shopId },
      include: dealInclude,
    });
  },

  async create(shopId: string, data: Omit<Prisma.DealUncheckedCreateInput, 'shopId'>, tx: Prisma.TransactionClient = prisma) {
    return tx.deal.create({
      data: { ...data, shopId },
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

  async delete(dealId: string, shopId: string) {
    return prisma.deal.delete({ where: { id: dealId, shopId } });
  },

  async deleteItemsByDeal(dealId: string) {
    return prisma.dealItem.deleteMany({ where: { dealId } });
  },
};