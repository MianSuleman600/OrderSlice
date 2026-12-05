import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../config/prisma.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { describeImage } from "../../features/Upload/media.view.js";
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
    const search = typeof req.query.search === "string" ? req.query.search.trim() : "";
    const sort = typeof req.query.sort === "string" ? req.query.sort : "recent";

    let orderBy: any = { createdAt: "desc" };
    if (sort === "rating") {
      orderBy = { shop: { profile: { avgRating: "desc" } } };
    } else if (sort === "prepTime") {
      orderBy = { shop: { settings: { avgPrepTimeMins: "asc" } } };
    } else if (sort === "name") {
      orderBy = { shop: { profile: { shopName: "asc" } } };
    }

    const savedShops = await prisma.savedShop.findMany({
      where: { customerId, shop: { deletedAt: null } },
      include: {
        shop: {
          include: {
            profile: {
              select: {
                shopName: true,
                slug: true,
                city: true,
                cuisineType: true,
                description: true,
                bannerUrl: true,
                bannerAsset: true,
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
      orderBy,
    });

    let filtered = savedShops;
    if (search) {
      filtered = savedShops.filter((s) => {
        const name = s.shop.profile?.shopName ?? "";
        const cuisine = s.shop.profile?.cuisineType ?? "";
        const city = s.shop.profile?.city ?? "";
        const q = search.toLowerCase();
        return (
          name.toLowerCase().includes(q) ||
          cuisine.toLowerCase().includes(q) ||
          city.toLowerCase().includes(q)
        );
      });
    }

    res.json({
      success: true,
      data: filtered.map((s) => ({
        id: s.id,
        shopId: s.shopId,
        savedAt: s.createdAt,
        shop: {
          id: s.shop.id,
          slug: s.shop.profile?.slug ?? s.shop.id,
          name: s.shop.profile?.shopName ?? "Unknown Shop",
          city: s.shop.profile?.city,
          cuisineType: s.shop.profile?.cuisineType,
          description: s.shop.profile?.description,
          bannerUrl: s.shop.profile?.bannerUrl,
          banner: describeImage(s.shop.profile?.bannerUrl, s.shop.profile?.bannerAsset),
          avgRating: s.shop.profile?.avgRating ?? 0,
          totalReviews: s.shop.profile?.totalReviews ?? 0,
          isAcceptingOrders: s.shop.isAcceptingOrders,
          avgPrepTimeMins: s.shop.settings?.avgPrepTimeMins ?? 0,
          deliveryFee: Number(s.shop.settings?.deliveryFee ?? 0),
          minOrderAmount: Number(s.shop.settings?.minOrderAmount ?? 0),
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

    const shop = await prisma.shop.findFirst({
      where: { id: shopId, deletedAt: null },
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