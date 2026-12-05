// src/features/Menu-items/Category/category.service.ts
//
// Business logic layer — delegates DB access to the repository.

import { lockMediaTarget, resolveMediaChange, scheduleRelease } from "../../Upload/media.attach.js";
import { withImage } from "../../Upload/media.view.js";
import { invalidateCache } from "../../../middleware/responseCache.js";
import { prisma } from "../../../config/prisma.js";
import { CategoryRepository } from "./category.repository.js";
import { AppError } from "../../../utils/AppError.js";
import { QuotaService } from "../../../services/quota.service.js";
import type {
  CreateCategoryDTO,
  UpdateCategoryDTO,
} from "./category.schema.js";

// ── Create ─────────────────────────────────────────────────────────────────────

export async function createCategory(shopId: string, data: CreateCategoryDTO) {
  const existing = await CategoryRepository.findByShopAndName(shopId, data.name);
  if (existing) throw new AppError("This category already exists", 409);

  const category = await prisma.$transaction(async (tx) => {
    const currentCount = await tx.category.count({ where: { shopId } });
    await QuotaService.assertWithinQuota(shopId, "categories", currentCount, tx);

    const media = await resolveMediaChange(tx, { ownerType: "SHOP", ownerId: shopId, allowedFolders: ["categories"] }, data);
    return tx.category.create({
      include: { imageAsset: true },
      data: {
        shopId,
        name:        data.name,
        description: data.description ?? null,
        ...media.fields,
        isActive:    data.isActive    ?? true,
      },
    });
  });
  void invalidateCache(`http-cache:/api/v1/customer/shops/${shopId}*`);
  return withImage(category);
}

// ── Update ─────────────────────────────────────────────────────────────────────

export async function updateCategory(
  shopId:     string,
  categoryId: string,
  data:       UpdateCategoryDTO,
) {
  const released = await prisma.$transaction(async tx => {
    if (data.imageAssetId !== undefined || data.imageUrl !== undefined) await lockMediaTarget(tx, `category:${categoryId}`);
    const current = await CategoryRepository.findById(shopId, categoryId, tx);
    if (!current) throw new AppError("Category not found", 404);
    const media = await resolveMediaChange(tx, { ownerType: "SHOP", ownerId: shopId, allowedFolders: ["categories"] }, data, current);
    const result = await CategoryRepository.updateByShop(shopId, categoryId, {
      ...(data.name !== undefined && { name: data.name }),
      ...(data.description !== undefined && { description: data.description }),
      ...(data.isActive !== undefined && { isActive: data.isActive }),
      ...media.fields,
    }, tx);
    if (result.count === 0) throw new AppError("Category not found", 404);
    return media.released;
  });
  await scheduleRelease(released);
  void invalidateCache(`http-cache:/api/v1/customer/shops/${shopId}*`);
  return true;
}

// ── Get single ─────────────────────────────────────────────────────────────────

export async function getCategory(shopId: string, categoryId: string) {
  const category = await CategoryRepository.findById(shopId, categoryId);
  if (!category) throw new AppError("Category not found", 404);
  return withImage(category);
}

// ── Get all (cursor-paginated) ─────────────────────────────────────────────────

export async function getCategories(
  shopId: string,
  cursor?: string,
  limit = 10,
) {
  const take = limit + 1;
  const categories = await CategoryRepository.findMany(shopId, { ...(cursor ? { cursor } : {}), take });

  let nextCursor: string | null = null;
  if (categories.length > limit) {
    const nextItem = categories.pop();
    nextCursor = nextItem!.id;
  }

  return {
    items:       categories.map(withImage),
    nextCursor,
    hasNextPage: !!nextCursor,
  };
}

// ── Delete (hard delete — no isDeleted field in schema) ────────────────────────

export async function deleteCategory(shopId: string, categoryId: string) {
  const result = await CategoryRepository.deleteByShop(shopId, categoryId);
  if (result.count === 0) throw new AppError("Category not found", 404);
  return true;
}