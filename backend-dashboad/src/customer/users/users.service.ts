import { prisma } from "../../config/prisma.js";
import { attachAsset, assertUnchangedImageUrl, lockMediaTarget, scheduleRelease } from "../../features/Upload/media.attach.js";
import { describeImage } from "../../features/Upload/media.view.js";
import { mediaStorageKey, mediaUrl } from "../../features/Upload/media.url.js";
import { uploadCustomerAvatar } from "../../features/Upload/upload.service.js";
import { logger } from "../../lib/logger.js";
import { AppError } from "../../utils/AppError.js";
import { normalizePakistaniMobile } from "../addresses/deliveryAddress.js";

type CustomerProfileInput = {
  fullName?: string;
  phone?: string;
  imageAssetId?: string | null;
  imageUrl?: string | null;
  avatarUrl?: string | null;
};

export async function updateCustomerProfile(
  userId: string,
  customerId: string | undefined,
  input: CustomerProfileInput,
  previous?: { avatarUrl: string | null; avatarAssetId: string | null },
) {
  const result = await prisma.$transaction(async tx => {
    const changesAvatar = input.imageAssetId !== undefined || input.imageUrl !== undefined || input.avatarUrl !== undefined;
    if (changesAvatar) await lockMediaTarget(tx, `customer-avatar:${userId}`);
    const current = await tx.profile.findUnique({
      where: { userId },
      select: { avatarUrl: true, avatarAssetId: true },
    });
    if (!current) throw new AppError("Customer profile not found", 404);
    if (previous && (previous.avatarUrl !== current.avatarUrl || previous.avatarAssetId !== current.avatarAssetId)) {
      throw new AppError("The profile photo changed. Please try again.", 409);
    }
    assertUnchangedImageUrl(input.imageUrl, current.avatarUrl);
    assertUnchangedImageUrl(input.avatarUrl, current.avatarUrl);

    let newUrl: string | null | undefined;
    if (input.imageAssetId !== undefined) {
      if (!customerId) throw new AppError("Customer ID not found in session", 400);
      const asset = input.imageAssetId
        ? await attachAsset(tx, { assetId: input.imageAssetId, ownerType: "CUSTOMER", ownerId: customerId, allowedFolders: ["avatar"] })
        : null;
      newUrl = asset ? mediaUrl(asset.baseKey, asset.width) : null;
    }
    const profile = await tx.profile.update({
      where: { userId },
      data: {
        fullName: input.fullName,
        phone: normalizePakistaniMobile(input.phone) ?? input.phone,
        ...(newUrl !== undefined && { avatarAssetId: input.imageAssetId, avatarUrl: newUrl }),
      },
      select: { fullName: true, phone: true, avatarUrl: true, avatarAssetId: true, avatarAsset: true },
    });
    const { avatarAsset, ...fields } = profile;
    return {
      data: { ...fields, avatar: describeImage(profile.avatarUrl, avatarAsset) },
      released: current.avatarAssetId !== profile.avatarAssetId ? current.avatarAssetId ?? undefined : undefined,
      previousLegacyKey: !current.avatarAssetId && current.avatarUrl && newUrl !== undefined && current.avatarUrl !== newUrl
        ? mediaStorageKey(current.avatarUrl)
        : undefined,
    };
  });
  await scheduleRelease(result.released);
  if (customerId && result.previousLegacyKey?.startsWith(`customers/${customerId}/`)) {
    logger.info({ customerId, previousKey: result.previousLegacyKey }, "Previous customer avatar queued for future cleanup");
  }
  return result.data;
}

export async function updateCustomerAvatar(userId: string, customerId: string, buffer: Buffer) {
  const previous = await prisma.profile.findUnique({ where: { userId }, select: { avatarUrl: true, avatarAssetId: true } });
  if (!previous) throw new AppError("Customer profile not found", 404);
  const uploaded = await uploadCustomerAvatar(customerId, buffer);
  const profile = await updateCustomerProfile(userId, customerId, { imageAssetId: uploaded.assetId }, previous);
  return { ...uploaded, ...profile };
}

/**
 * Soft-deletes / anonymizes a customer account while preserving order history
 * for shops' accounting records with personal fields scrubbed.
 */
export async function deleteCustomerAccount(userId: string, customerId: string | undefined) {
  const releasedAvatarId = await prisma.$transaction(async (tx) => {
    const profile = await tx.profile.findUnique({
      where: { userId },
      select: { id: true, avatarAssetId: true, customer: { select: { id: true } } },
    });
    if (!profile) throw new AppError("Customer profile not found", 404);

    const resolvedCustomerId = customerId ?? profile.customer?.id;

    await tx.user.update({
      where: { id: userId },
      data: {
        email: `deleted+${userId}@deleted.orderslice.invalid`,
        password: "account-deleted",
      },
    });

    await tx.profile.update({
      where: { userId },
      data: {
        fullName: "Deleted User",
        phone: null,
        avatarUrl: null,
        avatarAssetId: null,
      },
    });

    await tx.userIdentity.deleteMany({ where: { userId } });
    await tx.guestCustomerSession.deleteMany({ where: { userId } });

    if (resolvedCustomerId) {
      await tx.order.updateMany({
        where: { customerId: resolvedCustomerId },
        data: {
          addressId: null,
          recipientName: "Deleted User",
          recipientPhone: null,
          checkoutPhone: null,
          deliveryAddressText: "Deleted address",
          deliveryLandmark: null,
          deliveryLat: null,
          deliveryLng: null,
        },
      });

      await tx.customerAddress.deleteMany({ where: { customerId: resolvedCustomerId } });
      await tx.savedShop.deleteMany({ where: { customerId: resolvedCustomerId } });
      await tx.cart.deleteMany({ where: { customerId: resolvedCustomerId } });
      await tx.deviceToken.deleteMany({ where: { customerId: resolvedCustomerId } });

      await tx.customer.update({
        where: { id: resolvedCustomerId },
        data: {
          verifiedAt: null,
          lastKnownLat: null,
          lastKnownLng: null,
          lastKnownCity: null,
          lastKnownArea: null,
          lastLocationSource: null,
          lastLocationAccuracy: null,
          lastLocationAt: null,
          notifyOrderUpdates: false,
          notifyPromotions: false,
        },
      });
    }

    return profile.avatarAssetId ?? undefined;
  });

  await scheduleRelease(releasedAvatarId);
  logger.info({ userId, customerId }, "Customer account deleted and personal data anonymized");
  return { deleted: true };
}
