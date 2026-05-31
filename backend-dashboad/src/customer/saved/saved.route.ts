import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../config/prisma.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { AppError } from "../../utils/AppError.js";

const router = Router();

type AuthUser = {
  id: string;
  customerId?: string;
  role: string;
};

function getCustomerId(req: { user?: AuthUser }): string {
  if (!req.user?.customerId) {
    throw new AppError("Customer ID not found in session", 400);
  }
  return req.user.customerId;
}

router.get(
  "/",
  asyncHandler(async (req, res) => {
    const customerId = getCustomerId(req);

    const savedShops = await prisma.savedShop.findMany({
      where: { customerId },
      include: {
        shop: {
          include: {
            profile: {
              select: {
                shopName: true,
                city: true,
                cuisineType: true,
                description: true,
                bannerUrl: true,
                avgRating: true,
                totalReviews: true,
              },
            },
            settings: {
              select: {
                avgPrepTimeMins: true,
                deliveryFee: true,
                minOrderAmount: true,
              },
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    res.json({
      success: true,
      data: savedShops.map((s) => ({
        id: s.id,
        shopId: s.shopId,
        savedAt: s.createdAt,
        shop: {
          id: s.shop.id,
          slug: s.shop.id,
          name: s.shop.profile?.shopName ?? "Unknown Shop",
          city: s.shop.profile?.city,
          cuisineType: s.shop.profile?.cuisineType,
          description: s.shop.profile?.description,
          bannerUrl: s.shop.profile?.bannerUrl,
          avgRating: s.shop.profile?.avgRating ?? 0,
          totalReviews: s.shop.profile?.totalReviews ?? 0,
          isAcceptingOrders: s.shop.isAcceptingOrders,
          avgPrepTimeMins: s.shop.settings?.avgPrepTimeMins ?? 0,
          deliveryFee: s.shop.settings?.deliveryFee ?? 0,
          minOrderAmount: s.shop.settings?.minOrderAmount ?? 0,
        },
      })),
    });
  })
);

const saveShopSchema = z.object({
  shopId: z.string().uuid("Invalid shop ID"),
});

router.post(
  "/",
  asyncHandler(async (req, res) => {
    const customerId = getCustomerId(req);
    const { shopId } = saveShopSchema.parse(req.body);

    const shop = await prisma.shop.findUnique({
      where: { id: shopId },
      select: { id: true, status: true },
    });

    if (!shop || shop.status !== "active") {
      throw new AppError("Shop not found or unavailable", 404);
    }

    const existing = await prisma.savedShop.findUnique({
      where: { customerId_shopId: { customerId, shopId } },
    });

    if (existing) {
      throw new AppError("Shop already saved", 400);
    }

    const saved = await prisma.savedShop.create({
      data: { customerId, shopId },
      include: {
        shop: {
          include: {
            profile: { select: { shopName: true } },
          },
        },
      },
    });

    res.status(201).json({
      success: true,
      data: { id: saved.id, shopId: saved.shopId },
    });
  })
);

router.delete(
  "/:shopId",
  asyncHandler(async (req, res) => {
    const customerId = getCustomerId(req);
    const shopId = req.params.shopId as string;

    if (!shopId) {
      throw new AppError("Shop ID is required", 400);
    }

    await prisma.savedShop.deleteMany({
      where: { customerId, shopId },
    });

    res.json({ success: true });
  })
);

router.get(
  "/check/:shopId",
  asyncHandler(async (req, res) => {
    const customerId = getCustomerId(req);
    const shopId = req.params.shopId as string;

    if (!shopId) {
      throw new AppError("Shop ID is required", 400);
    }

    const exists = await prisma.savedShop.findUnique({
      where: { customerId_shopId: { customerId, shopId } },
    });

    res.json({ success: true, data: { saved: !!exists } });
  })
);

export default router;