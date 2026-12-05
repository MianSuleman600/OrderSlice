// src/features/banners/banners.repository.ts
//
// Data-access layer for banners — all Prisma queries in one place.

import type { Prisma } from "../../../generated/prisma/client.js";
import { prisma } from "../../config/prisma.js";

export const BannersRepository = {
  async create(data: Prisma.BannerCreateInput) {
    return prisma.banner.create({ data });
  },

  async findMany(where: Prisma.BannerWhereInput, orderBy: Prisma.BannerOrderByWithRelationInput[]) {
    return prisma.banner.findMany({ where, orderBy, include: { imageAsset: true } });
  },

  async findById(shopId: string, bannerId: string) {
    return prisma.banner.findFirst({
      where: { id: bannerId, shopId },
      include: { imageAsset: true },
    });
  },

  async update(bannerId: string, data: Prisma.BannerUpdateInput) {
    return prisma.banner.update({
      where: { id: bannerId },
      data,
    });
  },

  async deleteByShop(shopId: string, bannerId: string) {
    return prisma.banner.delete({
      where: { id: bannerId, shopId },
    });
  },

  /** Check if a menu item link target exists. */
  async findMenuItemById(shopId: string, linkId: string, tx: Prisma.TransactionClient = prisma) {
    return tx.menuItem.findFirst({
      where: { id: linkId, shopId },
      select: { id: true },
    });
  },

  /** Check if a category link target exists. */
  async findCategoryById(shopId: string, linkId: string, tx: Prisma.TransactionClient = prisma) {
    return tx.category.findFirst({
      where: { id: linkId, shopId },
      select: { id: true },
    });
  },
};
