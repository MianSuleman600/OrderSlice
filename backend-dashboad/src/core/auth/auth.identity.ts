import { prisma } from "../../config/prisma.js";
import { guestEmailSuffix } from "./guestCustomer.js";
import { AppError } from "../../utils/AppError.js";

/**
 * Find a User by provider identity.
 * Returns null if no match.
 */
export async function findUserByIdentity(
  provider: string,
  providerUserId: string,
): Promise<{ id: string; email: string; role: string } | null> {
  const identity = await prisma.userIdentity.findUnique({
    where: { provider_providerUserId: { provider, providerUserId } },
    include: { user: { select: { id: true, email: true, role: true } } },
  });
  return identity?.user ?? null;
}

/**
 * Create an Identity record linking a provider account to an internal User.
 */
export async function createIdentity(
  provider: string,
  providerUserId: string,
  userId: string,
  email?: string,
): Promise<void> {
  await prisma.userIdentity.create({
    data: { provider, providerUserId, userId, email: email ?? null },
  });
}

/**
 * Find or create a User by provider identity.
 *
 * Resolution order:
 * 1. Lookup (provider, providerUserId) → return linked User
 * 2. Backward compat: User.id === providerUserId (old records where id = supabaseUid) → link + return
 * 3. Lookup by email → link + return (email-based linking)
 * 4. Create new User with internal UUID + new Identity
 */
export async function findOrCreateUser(
  provider: string,
  providerUserId: string,
  email: string,
  role: "customer" | "owner" | "admin",
  requireVerifiedEmailLink = false,
): Promise<{ id: string; email: string; role: string; isNew: boolean }> {
  if (email.trim().toLowerCase().endsWith(guestEmailSuffix)) throw new AppError("Email is reserved", 400);
  // 1. Identity lookup
  const existing = await findUserByIdentity(provider, providerUserId);
  if (existing) return { ...existing, isNew: false };

  // 2. Backward compat: old records where User.id === supabaseUid
  if (provider === "supabase") {
    const oldUser = await prisma.user.findUnique({
      where: { id: providerUserId },
      select: { id: true, email: true, role: true },
    });
    if (oldUser) {
      await createIdentity(provider, providerUserId, oldUser.id, email);
      return { ...oldUser, isNew: false };
    }
  }

  // 3. Lookup by email — only link when the existing record has the SAME role.
  //    If roles differ (e.g. a customer email invited as a shop owner) we fall
  //    through to step 4 and create a separate User, preventing cross-role
  //    account merges that could grant unintended privileges.
  if (email) {
    const byEmail = await prisma.user.findUnique({
      where: { email },
      select: { id: true, email: true, role: true, profile: { select: { customer: { select: { verifiedAt: true } } } } },
    });
    if (byEmail && byEmail.role === role) {
      if (requireVerifiedEmailLink && !byEmail.profile?.customer?.verifiedAt) {
        throw new AppError("Sign in with your password and verify your email before linking Google.", 403);
      }
      await createIdentity(provider, providerUserId, byEmail.id, email);
      return { ...byEmail, isNew: false };
    }
  }

  // 4. Create new User + Identity
  const user = await prisma.user.create({
    data: {
      email,
      role,
      password: "supabase-managed",
      identities: {
        create: { provider, providerUserId, email: email ?? null },
      },
    },
    select: { id: true, email: true, role: true },
  });

  return { ...user, isNew: true };
}
