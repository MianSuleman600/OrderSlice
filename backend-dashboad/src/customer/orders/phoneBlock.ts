import { prisma } from "../../config/prisma.js";
import { AppError } from "../../utils/AppError.js";

/**
 * Reject checkout/registration for a phone number a platform admin blocked.
 *
 * The stored value is always normalised E.164, so callers should pass the
 * output of `normalizePakistaniMobile()`.
 */
export async function assertPhoneNotBlocked(
  phone: string | null | undefined,
): Promise<void> {
  if (!phone) return;

  const blocked = await prisma.blockedPhone.findUnique({
    where:  { phone },
    select: { id: true },
  });

  if (blocked) {
    throw new AppError(
      "This phone number has been blocked from placing orders. Please contact support.",
      403,
      "PHONE_BLOCKED",
    );
  }
}
