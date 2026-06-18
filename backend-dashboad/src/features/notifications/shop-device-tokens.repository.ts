import { prisma } from "../../config/prisma.js";

export const ShopDeviceTokensRepository = {
  async upsert(shopId: string, token: string, platform: string) {
    return prisma.shopDeviceToken.upsert({
      where:  { shopId_token: { shopId, token } },
      create: { shopId, token, platform },
      update: { platform, updatedAt: new Date() },
    });
  },

  async delete(shopId: string, token: string) {
    return prisma.shopDeviceToken.deleteMany({
      where: { shopId, token },
    });
  },

  async findByShopIds(shopIds: string[]) {
    return prisma.shopDeviceToken.findMany({
      where:  { shopId: { in: shopIds } },
      select: { token: true, shopId: true },
    });
  },

  async deleteInvalid(tokens: string[]) {
    if (tokens.length === 0) return;
    return prisma.shopDeviceToken.deleteMany({
      where: { token: { in: tokens } },
    });
  },
};
