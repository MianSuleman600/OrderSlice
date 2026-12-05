// src/features/Menu-items/items/items.repository.ts
//
// Data-access layer for menu items and variants.

import type { Prisma } from "../../../../generated/prisma/client.js";
import { prisma } from "../../../config/prisma.js";

const menuItemInclude = {
  imageAsset: true,
  variants:  { orderBy: { sizeName: "asc" as const } },
  category:  { select: { id: true, name: true } },
} satisfies Prisma.MenuItemInclude;

const menuItemWithRecipesInclude = {
  ...menuItemInclude,
  recipes: { select: { id: true, variantId: true, isActive: true } },
} satisfies Prisma.MenuItemInclude;

export const MenuItemsRepository = {
  // ── Transactions ────────────────────────────────────────────────────────────
  transaction: prisma.$transaction.bind(prisma),

  // ── Category guard ──────────────────────────────────────────────────────────
  async findCategoryInTx(tx: Prisma.TransactionClient, shopId: string, categoryId: string) {
    return tx.category.findFirst({
      where: { id: categoryId, shopId },
    });
  },

  // ── MenuItem CRUD ───────────────────────────────────────────────────────────
  async findDuplicateInTx(
    tx: Prisma.TransactionClient,
    shopId: string,
    categoryId: string,
    name: string,
    excludeId?: string,
  ) {
    return tx.menuItem.findFirst({
      where: {
        shopId,
        categoryId,
        name,
        ...(excludeId ? { NOT: { id: excludeId } } : {}),
      },
    });
  },

  async findUniqueCompound(shopId: string, categoryId: string, name: string) {
    return prisma.menuItem.findUnique({
      where: { shopId_categoryId_name: { shopId, categoryId, name } },
    });
  },

  async createInTx(tx: Prisma.TransactionClient, data: Prisma.MenuItemUncheckedCreateInput) {
    return tx.menuItem.create({ data });
  },

  async findByIdWithRelationsInTx(tx: Prisma.TransactionClient, menuItemId: string) {
    return tx.menuItem.findUnique({
      where:   { id: menuItemId },
      include: menuItemInclude,
    });
  },

  async findByIdInTx(tx: Prisma.TransactionClient, shopId: string, menuItemId: string) {
    return tx.menuItem.findFirst({
      where: { id: menuItemId, shopId },
    });
  },

  async updateInTx(tx: Prisma.TransactionClient, menuItemId: string, data: Prisma.MenuItemUncheckedUpdateInput) {
    return tx.menuItem.update({
      where: { id: menuItemId },
      data,
    });
  },

  async findMany(shopId: string, where: Prisma.MenuItemWhereInput, opts: { take: number; cursor?: string }) {
    return prisma.menuItem.findMany({
      where: { shopId, deletedAt: null, ...where },
      take: opts.take,
      ...(opts.cursor && { cursor: { id: opts.cursor }, skip: 1 }),
      orderBy: [{ displayPriority: "desc" }, { createdAt: "desc" }],
      include: menuItemInclude,
    });
  },

  async findByIdWithRecipes(shopId: string, menuItemId: string) {
    return prisma.menuItem.findFirst({
      where:   { id: menuItemId, shopId },
      include: menuItemWithRecipesInclude,
    });
  },

  async findByShop(shopId: string, menuItemId: string) {
    return prisma.menuItem.findFirst({ where: { id: menuItemId, shopId } });
  },

  async deleteById(menuItemId: string) {
    return prisma.menuItem.delete({ where: { id: menuItemId } });
  },

  async softDeleteById(menuItemId: string, tx: Prisma.TransactionClient = prisma) {
    return tx.menuItem.update({
      where: { id: menuItemId },
      data:  { deletedAt: new Date(), isActive: false },
    });
  },

  async findDeleted(shopId: string) {
    return prisma.menuItem.findMany({
      where:   { shopId, deletedAt: { not: null } },
      include: menuItemInclude,
      orderBy: { deletedAt: "desc" },
    });
  },

  async restoreById(shopId: string, menuItemId: string, tx: Prisma.TransactionClient = prisma) {
    return tx.menuItem.update({
      where: { id: menuItemId, shopId },
      data:  { deletedAt: null, isActive: true },
      include: menuItemInclude,
    });
  },

  // ── Variant CRUD ────────────────────────────────────────────────────────────
  async createVariantsInTx(tx: Prisma.TransactionClient, data: Prisma.VariantCreateManyInput[]) {
    return tx.variant.createMany({ data });
  },

  async upsertVariantInTx(
    tx: Prisma.TransactionClient,
    menuItemId: string,
    sizeName: string,
    update: Prisma.VariantUpdateInput,
    create: Prisma.VariantCreateInput,
  ) {
    return tx.variant.upsert({
      where: { menuItemId_sizeName: { menuItemId, sizeName } },
      update,
      create,
    });
  },

  async findVariantByShop(shopId: string, menuItemId: string, variantId: string) {
    return prisma.variant.findFirst({ where: { id: variantId, menuItemId, shopId } });
  },

  async findVariantByUnique(menuItemId: string, sizeName: string) {
    return prisma.variant.findUnique({
      where: { menuItemId_sizeName: { menuItemId, sizeName } },
    });
  },

  async createVariant(data: Prisma.VariantCreateInput) {
    return prisma.variant.create({ data });
  },

  async updateVariant(variantId: string, data: Prisma.VariantUpdateInput) {
    return prisma.variant.update({ where: { id: variantId }, data });
  },

  async deleteVariant(variantId: string) {
    return prisma.variant.delete({ where: { id: variantId } });
  },
};
