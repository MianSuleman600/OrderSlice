import type { Prisma } from "../../../generated/prisma/client.js";
import { lockMediaTarget, resolveMediaChange, scheduleRelease } from "../Upload/media.attach.js";
import { withImage } from "../Upload/media.view.js";
import { invalidateCache } from "../../middleware/responseCache.js";
import { DealsRepository, dealInclude } from "./deals.repository.js";
import { AppError } from "../../utils/AppError.js";
import { prisma } from "../../config/prisma.js";
import type { CreateDealDTO, UpdateDealDTO } from "./deals.schema.js";

function describeDeal(deal: Prisma.DealGetPayload<{ include: typeof dealInclude }>) {
  return withImage({ ...deal, items: deal.items.map(item => ({ ...item, menuItem: withImage(item.menuItem) })) });
}

export const DealsService = {
  async listDeals(shopId: string) {
    return (await DealsRepository.findManyByShop(shopId)).map(describeDeal);
  },

  async getDeal(dealId: string, shopId: string) {
    const deal = await DealsRepository.findByIdAndShop(dealId, shopId);
    if (!deal) throw new AppError("Deal not found", 404);
    return describeDeal(deal);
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
    const { items, imageUrl, imageAssetId, ...dealData } = data;
    await this.assertItemsBelongToShop(shopId, items);
    this.assertDealPricing(dealData.dealPrice, items);
    const deal = await prisma.$transaction(async tx => {
      const media = await resolveMediaChange(tx, { ownerType: "SHOP", ownerId: shopId, allowedFolders: ["deals"] }, { imageUrl, imageAssetId });
      return DealsRepository.create(shopId, {
        title: dealData.title,
        description: dealData.description ?? null,
        ...media.fields,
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
      }, tx);
    });
    void invalidateCache(`http-cache:/api/v1/customer/shops/${shopId}*`);
    return describeDeal(deal);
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
    const { items, imageUrl, imageAssetId, ...dealData } = data;

    if (items) {
      await this.assertItemsBelongToShop(shopId, items);
    }

    // Replace items + update deal atomically so a partial failure can never
    // leave the deal with zero items.
    const result = await prisma.$transaction(async tx => {
      if (imageAssetId !== undefined || imageUrl !== undefined) await lockMediaTarget(tx, `deal:${dealId}`);
      const existing = await DealsRepository.findByIdAndShop(dealId, shopId, tx);
      if (!existing) throw new AppError("Deal not found", 404);
      const media = await resolveMediaChange(tx, { ownerType: "SHOP", ownerId: shopId, allowedFolders: ["deals"] }, { imageUrl, imageAssetId }, existing);
      if (items) {
        await tx.dealItem.deleteMany({ where: { dealId } });
      }
      const deal = await tx.deal.update({
        where: { id: dealId, shopId },
        data: {
          ...dealData,
          ...media.fields,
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
        include: dealInclude,
      });
      return { deal: describeDeal(deal), released: media.released };
    });
    await scheduleRelease(result.released);
    void invalidateCache(`http-cache:/api/v1/customer/shops/${shopId}*`);
    return result.deal;
  },

  async deleteDeal(dealId: string, shopId: string) {
    const deal = await DealsRepository.delete(dealId, shopId).catch(error => {
      if (error?.code === "P2025") throw new AppError("Deal not found", 404);
      throw error;
    });
    await scheduleRelease(deal.imageAssetId);
    void invalidateCache("http-cache:/api/v1/customer/shops/" + shopId + "*");
  },

  async getActiveDealsByShop(shopId: string) {
    const deals = await prisma.deal.findMany({ where: { shopId, isActive: true }, include: dealInclude });
    return deals.map(describeDeal);
  },
};