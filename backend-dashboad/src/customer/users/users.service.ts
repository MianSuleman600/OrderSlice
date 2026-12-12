import { prisma } from "../../config/prisma.js";
import { createAnonClient, supabaseAdmin } from "../../config/supabaseClient.js";
import { findSupabaseAuthUser, resolveAuthUserHasPassword } from "../../core/auth/auth.identity.js";
import { signedInWithin } from "../../core/auth/auth.session.js";
import { auditLog } from "../../core/auth/auth.audit.js";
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
 * OAuth-only accounts have no password to re-enter, so possession of an
 * unlocked device must not be enough to delete the account. Require the
 * access token itself to come from a sign-in in the last 10 minutes, read
 * from the JWT `amr` claim (GoTrue timestamp) with `iat` as fallback.
 */
const RECENT_LOGIN_WINDOW_MS = 10 * 60 * 1000;

/**
 * Verifies that the caller may delete this account.
 *  - password accounts: re-enter the current password.
 *  - OAuth-only accounts: the access token must be from a sign-in in the last
 *    10 minutes (`amr` timestamp, `iat` fallback).
 *  - guests / already-deleted auth rows: the typed DELETE is enough.
 */
async function authorizeDeletion(
  authUser: Awaited<ReturnType<typeof findSupabaseAuthUser>>,
  credentials: { password?: string | undefined } | undefined,
  accessToken: string | undefined,
): Promise<void> {
  if (!authUser) return;

  const hasPassword = await resolveAuthUserHasPassword(authUser);

  if (hasPassword && authUser.email) {
    if (!credentials?.password) {
      throw new AppError("Enter your password to delete your account.", 400);
    }

    const verifier = createAnonClient();
    try {
      const { error } = await verifier.auth.signInWithPassword({
        email:    authUser.email,
        password: credentials.password,
      });
      if (error) throw new AppError("Password is incorrect.", 400);
    } finally {
      await verifier.auth.signOut().catch(() => {});
    }
    return;
  }

  if (!accessToken || !signedInWithin(accessToken, RECENT_LOGIN_WINDOW_MS)) {
    throw new AppError(
      "For your security, sign in with Google again before deleting your account.",
      403,
    );
  }
}

/**
 * Step 1 of deletion: mark the customer so every authenticated request is
 * rejected and a retry job can find the account if a later step fails.
 */
async function markPendingDeletion(
  userId: string,
  customerId: string | undefined,
): Promise<string | undefined> {
  const resolvedCustomerId =
    customerId ??
    (
      await prisma.profile.findUnique({
        where:  { userId },
        select: { customer: { select: { id: true } } },
      })
    )?.customer?.id;

  if (!resolvedCustomerId) return undefined;

  try {
    await prisma.customer.update({
      where: { id: resolvedCustomerId },
      data:  { status: "pending_deletion" },
    });
  } catch (err) {
    // Row vanished — continue; there is no status left to guard.
    if ((err as { code?: string }).code === "P2025") return undefined;
    throw err;
  }

  return resolvedCustomerId;
}

/**
 * Step 3 of deletion: anonymize the public schema while preserving order
 * history for shops. Runs only after the Supabase Auth user is gone, so a
 * failure here leaves a `pending_deletion` row that the retry job can finish.
 */
async function anonymizeAccount(
  userId: string,
  customerId: string | undefined,
): Promise<string | undefined> {
  return prisma.$transaction(async (tx) => {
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
          status: "deleted",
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
}

/**
 * Deletes a customer account: verifies the caller, then runs the multi-step
 * deletion (pending → Auth delete → anonymize).
 *
 * Guest accounts have no Supabase Auth record; for them only the typed
 * confirmation is required and the Auth step is skipped.
 */
export async function deleteCustomerAccount(
  userId: string,
  customerId: string | undefined,
  credentials?: { password?: string | undefined; confirm?: string | undefined },
  accessToken?: string,
) {
  if (credentials?.confirm?.trim().toUpperCase() !== "DELETE") {
    throw new AppError("Type DELETE to confirm account deletion.", 400);
  }

  const authUser = await findSupabaseAuthUser(userId);
  await authorizeDeletion(authUser, credentials, accessToken);

  return completeAccountDeletion(userId, customerId);
}

/**
 * Runs (or resumes) the deletion pipeline for an already-authorized account.
 *
 * Order matters:
 *   1. mark pending_deletion — blocks login immediately, gives the retry job
 *      a durable pointer if anything below fails;
 *   2. delete the Supabase Auth user — kills the login and every session;
 *   3. anonymize public data — sets customer.status = "deleted".
 *
 * Every step is idempotent, so the retry job can call this repeatedly:
 * a missing Auth user is treated as already deleted, and the anonymize
 * transaction either applied completely or not at all.
 */
export async function completeAccountDeletion(
  userId: string,
  customerId: string | undefined,
): Promise<{ deleted: true }> {
  const resolvedCustomerId = await markPendingDeletion(userId, customerId);

  const authUser = await findSupabaseAuthUser(userId);
  if (authUser) {
    const { error: deleteAuthError } = await supabaseAdmin.auth.admin.deleteUser(authUser.id);
    if (deleteAuthError) {
      logger.error(
        { userId, supabaseUid: authUser.id, error: deleteAuthError.message },
        "Account left in pending_deletion — Supabase user deletion failed, retry job will finish",
      );
      throw new AppError("Could not complete account deletion. Please try again.", 502);
    }
  }

  const releasedAvatarId = await anonymizeAccount(userId, resolvedCustomerId);

  await prisma.userIdentity.deleteMany({ where: { userId } }).catch((err: unknown) => {
    logger.warn({ userId, supabaseUid: authUser?.id, err }, "Failed to remove identity rows after account deletion");
  });

  auditLog("auth.account.delete", {
    userId,
    email: authUser?.email ?? undefined,
    metadata: { supabaseUid: authUser?.id ?? null, hadAuthUser: Boolean(authUser) },
  });

  await scheduleRelease(releasedAvatarId);
  logger.info(
    { userId, customerId: resolvedCustomerId, supabaseUid: authUser?.id ?? null },
    "Customer account deleted and personal data anonymized",
  );
  return { deleted: true };
}
