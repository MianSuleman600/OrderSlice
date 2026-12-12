import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../config/prisma.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { AppError } from "../../utils/AppError.js";
import { uploadSingleImage } from "../../utils/multer.js";
import { assertUnchangedImageUrl, legacyImageUrlField, mediaAssetIdField } from "../../features/Upload/media.attach.js";
import { deleteCustomerAccount, updateCustomerAvatar, updateCustomerProfile } from "./users.service.js";
import { clearTokenCookies } from "../../core/auth/auth.controller.js";
import { ACCESS_COOKIE_BY_ROLE } from "../../core/auth/auth.principal.js";
import { sensitiveIpRateLimit, sensitiveUserRateLimit } from "../../core/auth/auth.rateLimit.js";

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
  imageAssetId: mediaAssetIdField,
  imageUrl: legacyImageUrlField,
  avatarUrl: legacyImageUrlField,
});

router.patch(
  "/profile",
  asyncHandler(async (req, res) => {
    const userId = req.user!.id;
    const body = profileSchema.parse(req.body);

    const updated = await updateCustomerProfile(userId, req.user?.customerId, body);

    res.json({ success: true, data: updated });
  })
);

router.post(
  "/profile/avatar",
  uploadSingleImage,
  asyncHandler(async (req, res) => {
    const userId = req.user!.id;

    const body = profileSchema.pick({ imageAssetId: true, imageUrl: true, avatarUrl: true }).parse(req.body ?? {});
    if (req.file) {
      assertUnchangedImageUrl(body.imageUrl);
      assertUnchangedImageUrl(body.avatarUrl);
      if (body.imageAssetId !== undefined) throw new AppError("Provide either a file or an asset ID.", 400);
    } else if (body.imageAssetId === undefined && body.imageUrl === undefined && body.avatarUrl === undefined) {
      throw new AppError("No file or asset ID provided", 400);
    }
    const customerId = getCustomerId(req);
    const updated = req.file
      ? await updateCustomerAvatar(userId, customerId, req.file.buffer)
      : await updateCustomerProfile(userId, customerId, body);

    res.json({ success: true, data: updated });
  })
);

const deleteAccountSchema = z.object({
  password: z.string().min(1).max(72).optional(),
  confirm:  z.string().min(1).max(20),
});

router.delete(
  "/account",
  sensitiveIpRateLimit,
  sensitiveUserRateLimit,
  asyncHandler(async (req, res) => {
    const userId = req.user!.id;
    const body = deleteAccountSchema.parse(req.body ?? {});
    const accessToken = req.cookies?.[ACCESS_COOKIE_BY_ROLE.customer] as string | undefined;
    const result = await deleteCustomerAccount(userId, req.user?.customerId, body, accessToken);
    clearTokenCookies(res, "customer");
    res.json({ success: true, data: result });
  })
);

export default router;