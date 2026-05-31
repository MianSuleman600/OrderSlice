// backend/src/features/Menu-items/MenuItem/menuItem.service.ts
//
// Business logic layer — delegates DB access to the repository.

import { Decimal } from "@prisma/client/runtime/client";
import { MenuItemsRepository } from "./items.repository.js";
import { AppError } from "../../../utils/AppError.js";
import { buildCommissionBreakdown } from "../../../utils/pricing.js";
import type {
  MenuItemCreateDTO,
  MenuItemUpdateDTO,
  VariantCreateDTO,
  VariantUpdateDTO,
  MenuItemQueryDTO,
} from "./items.schema.js";

function toDecimal(value?: number | null): Decimal | null {
  return value != null ? new Decimal(value) : null;
}

function toNumber(value?: Decimal | number | null): number {
  if (value == null) return 0;
  return Number(value);
}

async function decorateVariantPricing<T extends { sellingPrice: Decimal | number }>(variant: T) {
  const pricing = await buildCommissionBreakdown(toNumber(variant.sellingPrice));
  return {
    ...variant,
    commissionAmount: pricing.commissionAmount,
    customerPrice: pricing.customerPrice,
  };
}

async function decorateMenuItemPricing<
  T extends {
    sellingPrice: Decimal | number;
    variants?: Array<{ sellingPrice: Decimal | number }>;
  },
>(item: T) {
  const pricing = await buildCommissionBreakdown(toNumber(item.sellingPrice));
  return {
    ...item,
    commissionAmount: pricing.commissionAmount,
    customerPrice: pricing.customerPrice,
    variants: await Promise.all(item.variants?.map((variant) => decorateVariantPricing(variant)) ?? []),
  };
}

// =============================================================================
// CREATE
// =============================================================================

export async function createMenuItem(shopId: string, data: MenuItemCreateDTO) {
  return MenuItemsRepository.transaction(async (tx) => {
    const category = await MenuItemsRepository.findCategoryInTx(tx, shopId, data.categoryId);
    if (!category) throw new AppError("Category not found", 404);

    const duplicate = await MenuItemsRepository.findDuplicateInTx(tx, shopId, data.categoryId, data.name);
    if (duplicate) throw new AppError("A menu item with this name already exists in this category", 409);

    const menuItem = await MenuItemsRepository.createInTx(tx, {
      shopId,
      categoryId:      data.categoryId,
      name:            data.name,
      description:     data.description ?? null,
      imageUrl:        data.imageUrl ?? null,
      displayPrepTime: data.displayPrepTime,
      displayPriority: data.displayPriority,
      itemBadge:       data.itemBadge ?? null,
      isActive:        data.isActive,
      trackInventory:  data.trackInventory,
      hasVariants:     data.hasVariants,
      sellingPrice:    new Decimal(data.sellingPrice ?? 0),
      originalPrice:   toDecimal(data.originalPrice),
    } as any);

    if (data.hasVariants && data.variants && data.variants.length > 0) {
      const sizeNames = data.variants.map((v) => v.sizeName);
      if (new Set(sizeNames).size !== sizeNames.length) {
        throw new AppError("Variant size names must be unique", 400);
      }

      await MenuItemsRepository.createVariantsInTx(
        tx,
        data.variants.map((v) => ({
          shopId,
          menuItemId:    menuItem.id,
          sizeName:      v.sizeName,
          sellingPrice:  new Decimal(v.sellingPrice),
          originalPrice: toDecimal(v.originalPrice),
          isAvailable:   v.isAvailable,
        })),
      );
    }

    const createdItem = await MenuItemsRepository.findByIdWithRelationsInTx(tx, menuItem.id);

    if (!createdItem) throw new AppError("Menu item not found after creation", 500);
    return await decorateMenuItemPricing(createdItem);
  });
}

// =============================================================================
// GET LIST
// =============================================================================

export async function getMenuItems(shopId: string, query: MenuItemQueryDTO) {
  const { cursor, limit, categoryId, isActive, search } = query;

  const where: Record<string, unknown> = {
    ...(categoryId && { categoryId }),
    ...(isActive !== undefined && { isActive }),
    ...(search && { name: { contains: search, mode: "insensitive" } }),
  };

  const items = await MenuItemsRepository.findMany(shopId, where as any, {
    take: limit + 1,
    ...(cursor ? { cursor } : {}),
  });

  const hasNextPage = items.length > limit;
  const data = hasNextPage ? items.slice(0, -1) : items;
  const nextCursor = hasNextPage ? data[data.length - 1]?.id : null;

  return { items: await Promise.all(data.map((item) => decorateMenuItemPricing(item))), nextCursor, hasNextPage };
}

// =============================================================================
// GET ONE
// =============================================================================

export async function getMenuItemById(shopId: string, menuItemId: string) {
  const item = await MenuItemsRepository.findByIdWithRecipes(shopId, menuItemId);

  if (!item) throw new AppError("Menu item not found", 404);
  return await decorateMenuItemPricing(item);
}

// =============================================================================
// UPDATE
// =============================================================================

export async function updateMenuItem(
  shopId: string,
  menuItemId: string,
  data: MenuItemUpdateDTO,
) {
  return MenuItemsRepository.transaction(async (tx) => {
    const existing = await MenuItemsRepository.findByIdInTx(tx, shopId, menuItemId);
    if (!existing) throw new AppError("Menu item not found", 404);

    if (data.categoryId) {
      const category = await MenuItemsRepository.findCategoryInTx(tx, shopId, data.categoryId);
      if (!category) throw new AppError("Category not found", 404);
    }

    if (data.name) {
      const categoryId = data.categoryId ?? existing.categoryId;
      const nameConflict = await MenuItemsRepository.findDuplicateInTx(tx, shopId, categoryId, data.name, menuItemId);
      if (nameConflict) {
        throw new AppError("A menu item with this name already exists in this category", 409);
      }
    }

    await MenuItemsRepository.updateInTx(tx, menuItemId, {
      ...(data.categoryId      !== undefined && { categoryId: data.categoryId }),
      ...(data.name            !== undefined && { name: data.name }),
      ...(data.description     !== undefined && { description: data.description }),
      ...(data.imageUrl        !== undefined && { imageUrl: data.imageUrl }),
      ...(data.displayPrepTime !== undefined && { displayPrepTime: data.displayPrepTime }),
      ...(data.displayPriority !== undefined && { displayPriority: data.displayPriority }),
      ...(data.itemBadge       !== undefined && { itemBadge: data.itemBadge }),
      ...(data.isActive        !== undefined && { isActive: data.isActive }),
      ...(data.trackInventory  !== undefined && { trackInventory: data.trackInventory }),
      ...(data.hasVariants     !== undefined && { hasVariants: data.hasVariants }),
      ...(data.sellingPrice    !== undefined && { sellingPrice: new Decimal(data.sellingPrice) }),
      ...(data.originalPrice   !== undefined && { originalPrice: toDecimal(data.originalPrice) }),
      updatedAt: new Date(),
    });

    if (data.variants && data.variants.length > 0) {
      await Promise.all(
        data.variants.map((v) =>
          MenuItemsRepository.upsertVariantInTx(
            tx,
            menuItemId,
            v.sizeName,
            {
              sellingPrice:  new Decimal(v.sellingPrice),
              originalPrice: toDecimal(v.originalPrice),
              isAvailable:   v.isAvailable,
              updatedAt:     new Date(),
            },
            {
              shopId,
              menuItemId,
              sizeName:      v.sizeName,
              sellingPrice:  new Decimal(v.sellingPrice),
              originalPrice: toDecimal(v.originalPrice),
              isAvailable:   v.isAvailable,
            } as any,
          )
        )
      );
    }

    const updatedItem = await MenuItemsRepository.findByIdWithRelationsInTx(tx, menuItemId);

    if (!updatedItem) throw new AppError("Menu item not found after update", 500);
    return await decorateMenuItemPricing(updatedItem);
  });
}

// =============================================================================
// DELETE
// =============================================================================

export async function deleteMenuItem(shopId: string, menuItemId: string) {
  const item = await MenuItemsRepository.findByShop(shopId, menuItemId);
  if (!item) throw new AppError("Menu item not found", 404);
  await MenuItemsRepository.deleteById(menuItemId);
  return true;
}

// =============================================================================
// VARIANT CRUD (individual endpoints)
// =============================================================================

export async function addVariant(shopId: string, menuItemId: string, data: VariantCreateDTO) {
  const menuItem = await MenuItemsRepository.findByShop(shopId, menuItemId);
  if (!menuItem) throw new AppError("Menu item not found", 404);
  if (!menuItem.hasVariants) throw new AppError("This menu item does not support variants", 400);

  const duplicate = await MenuItemsRepository.findVariantByUnique(menuItemId, data.sizeName);
  if (duplicate) throw new AppError("A variant with this size name already exists", 409);

  const variant = await MenuItemsRepository.createVariant({
    shopId,
    menuItemId,
    sizeName:      data.sizeName,
    sellingPrice:  new Decimal(data.sellingPrice),
    originalPrice: toDecimal(data.originalPrice),
    isAvailable:   data.isAvailable,
  } as any);

  return await decorateVariantPricing(variant);
}

export async function updateVariant(
  shopId: string,
  menuItemId: string,
  variantId: string,
  data: VariantUpdateDTO,
) {
  const variant = await MenuItemsRepository.findVariantByShop(shopId, menuItemId, variantId);
  if (!variant) throw new AppError("Variant not found", 404);

  if (data.sizeName && data.sizeName !== variant.sizeName) {
    const conflict = await MenuItemsRepository.findVariantByUnique(menuItemId, data.sizeName);
    if (conflict) throw new AppError("A variant with this size name already exists", 409);
  }

  const updatedVariant = await MenuItemsRepository.updateVariant(variantId, {
    ...(data.sizeName      !== undefined && { sizeName: data.sizeName }),
    ...(data.sellingPrice  !== undefined && { sellingPrice: new Decimal(data.sellingPrice) }),
    ...(data.originalPrice !== undefined && { originalPrice: toDecimal(data.originalPrice) }),
    ...(data.isAvailable   !== undefined && { isAvailable: data.isAvailable }),
    updatedAt: new Date(),
  });

  return await decorateVariantPricing(updatedVariant);
}

export async function deleteVariant(shopId: string, menuItemId: string, variantId: string) {
  const variant = await MenuItemsRepository.findVariantByShop(shopId, menuItemId, variantId);
  if (!variant) throw new AppError("Variant not found", 404);
  await MenuItemsRepository.deleteVariant(variantId);
  return true;
}
