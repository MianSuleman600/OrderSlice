
import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../config/prisma.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { AppError } from "../../utils/AppError.js";
import { rateLimiter } from "../../middleware/rateLimiter.js";
import { describeImage } from "./media.view.js";

export const customerMediaReports = Router();
customerMediaReports.post("/", rateLimiter({ max: 10, windowMs: 3600000, keyBy: "userId" }), asyncHandler(async (req, res) => {
  const body = z.object({ assetId: z.cuid(), reason: z.string().trim().min(5).max(500) }).strict().parse(req.body);
  const asset = await prisma.mediaAsset.findFirst({ where: {
    id: body.assetId, status: "ATTACHED", ownerType: "SHOP",
    OR: [
      { menuItems: { some: { deletedAt: null, isActive: true, shop: { status: "active", deletedAt: null } } } },
      { banners: { some: { isActive: true, shop: { status: "active", deletedAt: null } } } },
      { shopBanners: { some: { shop: { status: "active", deletedAt: null } } } },
    ],
  }, select: { id: true } });
  if (!asset) throw new AppError("Image unavailable", 404);
  const report = await prisma.mediaReport.create({ data: { ...body, reporterId: req.user!.id } });
  res.status(201).json({ success: true, data: { id: report.id } });
}));

export const adminMediaReports = Router();
adminMediaReports.get("/media-reports", asyncHandler(async (req, res) => {
  const { cursor } = z.object({ cursor: z.cuid().optional() }).parse(req.query);
  const rows = await prisma.mediaReport.findMany({
    take: 51, orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    ...(cursor && { cursor: { id: cursor }, skip: 1 }),
  });
  const reports = rows.slice(0, 50);
  const assets = await prisma.mediaAsset.findMany({ where: { id: { in: reports.map(row => row.assetId) } } });
  const images = new Map(assets.map(asset => [asset.id, describeImage(null, asset, true)]));
  res.json({ success: true, data: { reports: reports.map(row => ({ ...row, image: images.get(row.assetId) ?? null })),
    nextCursor: rows.length > 50 ? reports.at(-1)?.id : null } });
}));
