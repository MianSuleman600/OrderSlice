import { prisma } from "../../config/prisma.js";
import { supabaseAdmin } from "../../config/supabaseClient.js";
import { guestEmailSuffix } from "./guestCustomer.js";
import { AppError } from "../../utils/AppError.js";

/**
 * Minimal user shape needed by auth flows: identity, plus the session guards
 * (`passwordUpdatedAt`) and the customer lifecycle state.
 */
export type InternalAccount = {
  id: string;
  email: string;
  role: string;
  passwordUpdatedAt: Date | null;
  profile: { customer: { status: string } | null } | null;
};

/**
 * Find a User by provider identity.
 * Returns null if no match.
 */
export async function findUserByIdentity(
  provider: string,
  providerUserId: string,
): Promise<InternalAccount | null> {
  const identity = await prisma.userIdentity.findUnique({
    where: { provider_providerUserId: { provider, providerUserId } },
    include: {
      user: {
        select: {
          id: true,
          email: true,
          role: true,
          passwordUpdatedAt: true,
          profile: { select: { customer: { select: { status: true } } } },
        },
      },
    },
  });
  return identity?.user ?? null;
}

/**
 * Find the Supabase Auth user linked to an internal user id.
 *
 * Resolution order:
 * 1. UserIdentity(provider="supabase") rows — the authoritative link
 * 2. Legacy rows where User.id === Supabase UID
 *
 * Stale/duplicate identity rows are tolerated: each candidate is checked
 * against Supabase Auth and the first live account wins.
 */
export async function findSupabaseAuthUser(internalUserId: string) {
  const identities = await prisma.userIdentity.findMany({
    where:   { userId: internalUserId, provider: "supabase" },
    orderBy: { createdAt: "desc" },
    select:  { providerUserId: true },
  });

  for (const { providerUserId } of identities) {
    const { data } = await supabaseAdmin.auth.admin.getUserById(providerUserId);
    if (data?.user) return data.user;
  }

  const { data: legacy } = await supabaseAdmin.auth.admin.getUserById(internalUserId);
  return legacy?.user ?? null;
}

/**
 * Resolve the Supabase Auth UID for an internal user id.
 *
 * Throws 409 when the account has no live Supabase Auth record (orphaned
 * mirror rows) so callers never pass an internal UUID to the admin API.
 */
export async function resolveSupabaseUid(internalUserId: string): Promise<string> {
  const authUser = await findSupabaseAuthUser(internalUserId);
  if (!authUser) {
    throw new AppError(
      "Your sign-in record is missing. Please sign in with Google or contact support.",
      409,
    );
  }
  return authUser.id;
}

/**
 * True when the Supabase account can sign in with an email + password.
 *
 * OAuth-only accounts (Google etc.) have no password. The metadata check is
 * fast but stays false forever for a Google account that later sets a
 * password through the recovery flow, so callers that need the truth should
 * use resolveAuthUserHasPassword() below.
 */
export function authUserHasPassword(user: {
  identities?: Array<{ provider: string }> | undefined;
  app_metadata?: Record<string, unknown> | undefined;
}): boolean {
  return (
    (user.identities ?? []).some((identity) => identity.provider === "email") ||
    user.app_metadata?.["provider"] === "email"
  );
}

/**
 * Authoritative password check.
 *
 * Falls back to `auth.users.encrypted_password` when the identity metadata
 * says "no password": Supabase keeps the original OAuth provider even after
 * a password is added, so metadata alone would keep reporting false.
 */
export async function resolveAuthUserHasPassword(user: {
  id: string;
  identities?: Array<{ provider: string }> | undefined;
  app_metadata?: Record<string, unknown> | undefined;
}): Promise<boolean> {
  if (authUserHasPassword(user)) return true;

  try {
    const rows = await prisma.$queryRawUnsafe<Array<{ has_password: boolean }>>(
      "SELECT (encrypted_password IS NOT NULL) AS has_password FROM auth.users WHERE id = $1::uuid",
      user.id,
    );
    return Boolean(rows[0]?.has_password);
  } catch (error) {
    console.warn(`[AUTH] password-state lookup failed uid=${user.id}`, error);
    return false;
  }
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
): Promise<InternalAccount & { isNew: boolean }> {
  if (email.trim().toLowerCase().endsWith(guestEmailSuffix)) throw new AppError("Email is reserved", 400);
  // 1. Identity lookup
  const existing = await findUserByIdentity(provider, providerUserId);
  if (existing) return { ...existing, isNew: false };

  // 2. Backward compat: old records where User.id === supabaseUid
  if (provider === "supabase") {
    const oldUser = await prisma.user.findUnique({
      where: { id: providerUserId },
      select: {
        id: true,
        email: true,
        role: true,
        passwordUpdatedAt: true,
        profile: { select: { customer: { select: { status: true } } } },
      },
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
      select: {
        id: true,
        email: true,
        role: true,
        passwordUpdatedAt: true,
        profile: { select: { customer: { select: { verifiedAt: true, status: true } } } },
      },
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
    select: {
      id: true,
      email: true,
      role: true,
      passwordUpdatedAt: true,
      profile: { select: { customer: { select: { status: true } } } },
    },
  });

  return { ...user, isNew: true };
}
