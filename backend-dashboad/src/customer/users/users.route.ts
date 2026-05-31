import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../config/prisma.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { AppError } from "../../utils/AppError.js";
import { uploadMiddleware } from "../../utils/multer.js";
import { uploadImage } from "../../features/Upload/upload.service.js";

const router = Router();

const locationSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  city: z.string().max(100).optional(),
  area: z.string().max(200).optional(),
  fullAddress: z.string().max(500).optional(),
  source: z.enum(["gps", "ip", "manual", "profile"]).optional(),
  accuracy: z.number().int().positive().optional().nullable(),
});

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

router.patch(
  "/location",
  asyncHandler(async (req, res) => {
    const customerId = getCustomerId(req);
    const body = locationSchema.parse(req.body);

    const updated = await prisma.customer.update({
      where: { id: customerId },
      data: {
        lastKnownLat: body.lat,
        lastKnownLng: body.lng,
        lastKnownCity: body.city ?? null,
        lastKnownArea: body.area ?? null,
        lastLocationSource: body.source ?? "gps",
        lastLocationAccuracy: body.accuracy ?? null,
        lastLocationAt: new Date(),
      },
      select: {
        id: true,
        lastKnownLat: true,
        lastKnownLng: true,
        lastKnownCity: true,
        lastKnownArea: true,
        lastLocationSource: true,
        lastLocationAccuracy: true,
        lastLocationAt: true,
      },
    });

    res.json({
      success: true,
      data: {
        lastKnownLat: updated.lastKnownLat,
        lastKnownLng: updated.lastKnownLng,
        lastKnownCity: updated.lastKnownCity,
        lastKnownArea: updated.lastKnownArea,
        lastLocationSource: updated.lastLocationSource,
        lastLocationAccuracy: updated.lastLocationAccuracy,
        lastLocationAt: updated.lastLocationAt,
      },
    });
  })
);

router.get(
  "/location",
  asyncHandler(async (req, res) => {
    const customerId = getCustomerId(req);

    const customer = await prisma.customer.findUnique({
      where: { id: customerId },
      select: {
        lastKnownLat: true,
        lastKnownLng: true,
        lastKnownCity: true,
        lastKnownArea: true,
        lastLocationSource: true,
        lastLocationAccuracy: true,
        lastLocationAt: true,
      },
    });

    res.json({
      success: true,
      data: customer,
    });
  })
);

const profileSchema = z.object({
  fullName: z.string().min(1).max(100).optional(),
  phone: z.string().min(1).max(20).optional(),
});

router.patch(
  "/profile",
  asyncHandler(async (req, res) => {
    const userId = req.user!.id;
    const body = profileSchema.parse(req.body);

    const updated = await prisma.profile.update({
      where: { userId },
      data: {
        ...(body.fullName !== undefined && { fullName: body.fullName }),
        ...(body.phone !== undefined && { phone: body.phone }),
      },
      select: { fullName: true, phone: true, avatarUrl: true },
    });

    res.json({ success: true, data: updated });
  })
);

router.post(
  "/profile/avatar",
  uploadMiddleware.single("file"),
  asyncHandler(async (req, res) => {
    const userId = req.user!.id;

    if (!req.file) {
      throw new AppError("No file uploaded", 400);
    }

    const { url } = await uploadImage("general", req.file);

    const updated = await prisma.profile.update({
      where: { userId },
      data: { avatarUrl: url },
      select: { avatarUrl: true },
    });

    res.json({ success: true, data: updated });
  })
);

export default router;