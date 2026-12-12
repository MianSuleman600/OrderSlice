import { createHash, randomBytes, randomUUID } from "node:crypto";
import { z } from "zod";
import { prisma } from "../../config/prisma.js";
import { normalizePakistaniMobile } from "../../customer/addresses/deliveryAddress.js";
import { assertPhoneNotBlocked } from "../../customer/orders/phoneBlock.js";
import { AppError } from "../../utils/AppError.js";
import type { AuthUser } from "./auth.types.js";

export const GUEST_SESSION_TTL = 30 * 24 * 60 * 60 * 1000;
const GUEST_TOKEN = /^guest_v1_[A-Za-z0-9_-]{43}$/;
export const guestEmailSuffix = "@guest.orderslice.invalid";

export const guestCheckoutSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  phone: z.string().trim().max(30).transform((value, ctx) => {
    const phone = normalizePakistaniMobile(value);
    if (phone) return phone;
    ctx.addIssue({ code: "custom", message: "Enter a valid Pakistani mobile number" });
    return z.NEVER;
  }),
});

export interface PhoneProofProvider {
  verify(phone: string, proof?: string): Promise<boolean>;
}

// This launch flow creates isolated guest accounts. It establishes no proof of phone ownership.
const unverifiedPhone: PhoneProofProvider = { verify: async () => false };

export function isGuestToken(token: string): boolean {
  return GUEST_TOKEN.test(token);
}

function digest(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export async function createGuestSession(
  { fullName, phone }: z.infer<typeof guestCheckoutSchema>,
  provider: PhoneProofProvider = unverifiedPhone,
): Promise<{ token: string; user: AuthUser }> {
  const token = `guest_v1_${randomBytes(32).toString("base64url")}`;
  await provider.verify(phone);
  await assertPhoneNotBlocked(phone);
  const user = await prisma.user.create({
    data: {
      email: `${randomUUID()}${guestEmailSuffix}`,
      role: "customer",
      guestSession: { create: { tokenDigest: digest(token), expiresAt: new Date(Date.now() + GUEST_SESSION_TTL) } },
      profile: { create: { fullName, phone, customer: { create: {
        status: "active", notifyPromotions: false,
      } } } },
    },
    select: { id: true, profile: { select: { customer: { select: { id: true } } } } },
  });
  return { token, user: { id: user.id, role: "customer", email: null, emailVerified: false, isGuest: true, fullName, phone, customerId: user.profile!.customer!.id } };
}

export async function resolveGuestPrincipal(token: string): Promise<AuthUser> {
  const session = await prisma.guestCustomerSession.findUnique({
    where: { tokenDigest: digest(token) },
    include: { user: { select: { id: true, role: true, profile: { include: { customer: true } } } } },
  });
  const profile = session?.user.profile;
  const customer = profile?.customer;
  if (!session || session.expiresAt <= new Date() || session.user.role !== "customer" || customer?.status !== "active" || !profile) {
    throw new AppError("Guest session expired. Start a new guest checkout.", 401);
  }
  return {
    id: session.user.id, role: "customer", email: null, emailVerified: false, isGuest: true,
    fullName: profile.fullName, phone: profile.phone, avatarUrl: profile.avatarUrl, customerId: customer.id,
  };
}

export async function revokeGuestSession(token: string): Promise<void> {
  await prisma.guestCustomerSession.deleteMany({ where: { tokenDigest: digest(token) } });
}
