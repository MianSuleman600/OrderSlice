import { DealsRepository } from "./deals.repository.js";
import { AppError } from "../../utils/AppError.js";
import { prisma } from "../../config/prisma.js";
import type { CreateDealDTO, UpdateDealDTO } from "./deals.schema.js";

export const DealsService = {
  async listDeals(shopId: string) {
    return DealsRepository.findManyByShop(shopId);
  },

  async getDeal(dealId: string) {
    const deal = await DealsRepository.findById(dealId);
    if (!deal) throw new AppError("Deal not found", 404);
    return deal;
  },

  async createDeal(shopId: string, data: CreateDealDTO) {
    const { items, ...dealData } = data;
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

  async updateDeal(dealId: string, shopId: string, data: UpdateDealDTO) {
    const existing = await DealsRepository.findByIdAndShop(dealId, shopId);
    if (!existing) throw new AppError("Deal not found", 404);

    const { items, ...dealData } = data;

    if (items) {
      await DealsRepository.deleteItemsByDeal(dealId);
    }

    return DealsRepository.update(dealId, {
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