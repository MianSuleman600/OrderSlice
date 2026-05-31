// src/features/Menu-items/Category/category.repository.ts
//
// Data-access layer for categories.

import { prisma } from "../../../config/prisma.js";

export const CategoryRepository = {
  async findByShopAndName(shopId: string, name: string) {
    return prisma.category.findUnique({
      where: { shopId_name: { shopId, name } },
    });
  },

  async create(data: {
    shopId: string;
    name: string;
    description?: string | null;
    imageUrl?: string | null;
    isActive?: boolean;
  }) {
    return prisma.category.create({
      data: {
        shopId:      data.shopId,
        name:        data.name,
        description: data.description ?? null,
        imageUrl:    data.imageUrl ?? null,
        isActive:    data.isActive ?? true,
      },
    });
  },

  async updateByShop(shopId: string, categoryId: string, data: Record<string, unknown>) {
    return prisma.category.updateMany({
      where: { id: categoryId, shopId },
      data,
    });
  },

  async findById(shopId: string, categoryId: string) {
    return prisma.category.findFirst({
      where: { id: categoryId, shopId },
    });
  },

  async findMany(shopId: string, opts: { cursor?: string; take: number }) {
    return prisma.category.findMany({
      where:   { shopId },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take:    opts.take,
      ...(opts.cursor && { cursor: { id: opts.cursor }, skip: 1 }),
    });
  },

  async deleteByShop(shopId: string, categoryId: string) {
    return prisma.category.deleteMany({
      where: { id: categoryId, shopId },
    });
  },
};
