import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../config/prisma.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { cacheResponse } from "../../middleware/responseCache.js";

const querySchema = z.object({
  q: z.string().trim().max(100).optional(),
});

const router = Router();

router.get(
  "/ingredients",
  cacheResponse(300),
  asyncHandler(async (req, res) => {
    const { q } = querySchema.parse(req.query);
    const ingredients = await prisma.ingredient.findMany({
      where: q
        ? {
            OR: [
              { nameEn: { contains: q, mode: "insensitive" } },
              { nameUr: { contains: q, mode: "insensitive" } },
              { slug: { contains: q, mode: "insensitive" } },
            ],
          }
        : undefined,
      orderBy: { nameEn: "asc" },
      select: {
        id: true,
        slug: true,
        nameEn: true,
        nameUr: true,
        imageUrl: true,
        isVeg: true,
      },
    });

    res.json({ success: true, data: { ingredients } });
  }),
);

export default router;
