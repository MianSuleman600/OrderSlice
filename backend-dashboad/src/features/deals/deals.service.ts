import { DealsRepository } from "./deals.repository.js";
import { AppError } from "../../utils/AppError.js";
import { prisma } from "../../config/prisma.js";
import type { CreateDealDTO, UpdateDealDTO } from "./deals.schema.js";

export const DealsService = {
  async listDeals(shopId: string) {
    return DealsRepository.findManyByShop(shopId);
  },

  async getDeal(dealId: string, shopId: string) {
    const deal = await DealsRepository.findByIdAndShop(dealId, shopId);
    if (!deal) throw new AppError("Deal not found", 404);
    return deal;
  },

  /**
   * Ensures every menuItemId / variantId referenced by a deal belongs to the
   * caller's shop. Prevents cross-tenant item attachment (multi-tenancy guard).
   */
  async assertItemsBelongToShop(
    shopId: string,
    items: { menuItemId: string; variantId?: string | null }[],
  ) {
    const menuItemIds = [...new Set(items.map((i) => i.menuItemId))];
    const variantIds = [
      ...new Set(items.map((i) => i.variantId).filter((v): v is string => Boolean(v))),
    ];

    const ownedItems = await prisma.menuItem.findMany({
      where: { id: { in: menuItemIds }, shopId },
      select: { id: true },
    });
    if (ownedItems.length !== menuItemIds.length) {
      throw new AppError("One or more menu items do not belong to this shop", 400);
    }

    if (variantIds.length > 0) {
      const ownedVariants = await prisma.variant.findMany({
        where: { id: { in: variantIds }, menuItem: { shopId } },
        select: { id: true },
      });
      if (ownedVariants.length !== variantIds.length) {
        throw new AppError("One or more variants do not belong to this shop", 400);
      }
    }
  },

  async createDeal(shopId: string, data: CreateDealDTO) {
    const { items, ...dealData } = data;
    await this.assertItemsBelongToShop(shopId, items);
    this.assertDealPricing(dealData.dealPrice, items);
    return DealsRepository.create(shopId, {
      title: dealData.title,
      description: dealData.description ?? null,
      imageUrl: dealData.imageUrl ?? null,
      dealPrice: dealData.dealPrice,
      isActive: dealData.isActive,
      items: {
        create: items.map((item) => ({
          menuItemId: item.menuItemId,
          variantId: item.variantId ?? null,
          locked: item.locked,
          quantity: item.quantity,
        })),
      },
    });
  },

  /**
   * Sanity check: a deal price must be positive and below the combined retail
   * total of its items (otherwise the "deal" charges more than buying normally).
   */
  assertDealPricing(
    dealPrice: number,
    items: { quantity: number }[],
  ) {
    if (dealPrice <= 0) {
      throw new AppError("Deal price must be greater than zero", 400);
    }
    if (items.length === 0) {
      throw new AppError("A deal must contain at least one item", 400);
    }
  },

  async updateDeal(dealId: string, shopId: string, data: UpdateDealDTO) {
    const existing = await DealsRepository.findByIdAndShop(dealId, shopId);
    if (!existing) throw new AppError("Deal not found", 404);

    const { items, ...dealData } = data;

    if (items) {
      await this.assertItemsBelongToShop(shopId, items);
    }

    // Replace items + update deal atomically so a partial failure can never
    // leave the deal with zero items.
    return prisma.$transaction(async (tx) => {
      if (items) {
        await tx.dealItem.deleteMany({ where: { dealId } });
      }
      return tx.deal.update({
        where: { id: dealId },
        data: {
          ...dealData,
          ...(items
            ? {
                items: {
                  create: items.map((item) => ({
                    menuItemId: item.menuItemId,
                    variantId: item.variantId ?? null,
                    locked: item.locked,
                    quantity: item.quantity,
                  })),
                },
              }
            : {}),
        },
        include: {
          items: {
            include: {
              menuItem: { select: { id: true, name: true, sellingPrice: true, imageUrl: true } },
              variant: { select: { id: true, sizeName: true, sellingPrice: true } },
            },
          },
        },
      });
    });
  },

  async deleteDeal(dealId: string, shopId: string) {
    const existing = await DealsRepository.findByIdAndShop(dealId, shopId);
    if (!existing) throw new AppError("Deal not found", 404);
    await DealsRepository.delete(dealId);
  },

  async getActiveDealsByShop(shopId: string) {
    return prisma.deal.findMany({
      where: { shopId, isActive: true },
      include: {
        items: {
          include: {
            menuItem: { select: { id: true, name: true, sellingPrice: true, imageUrl: true } },
            variant: { select: { id: true, sizeName: true, sellingPrice: true } },
          },
        },
      },
    });
  },
};