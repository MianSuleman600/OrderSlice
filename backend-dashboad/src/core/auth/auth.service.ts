// src/core/auth/auth.service.ts
//
// ┌─────────────────────────────────────────────────────────────────────────┐
// │  Auth Service — single source of truth for all auth operations          │
// │                                                                          │
// │  Email strategy:                                                         │
// │  All transactional emails go through Supabase's built-in email system.  │
// │  Configure Auth → SMTP Settings in the Supabase dashboard to point at   │
// │  your own provider (SendGrid, Resend, SES, etc.). This removes the      │
// │  3 emails/hour shared-sender limit entirely.                            │
// │                                                                          │
// │  OTP flow (customer registration):                                       │
// │    registerCustomer() → supabase.auth.signUp() → confirmation email     │
// │    verifyOtp()        → supabase.auth.verifyOtp() → auto-login          │
// │    resendOtp()        → supabase.auth.resend()    → fresh 6-digit code  │
// │                                                                          │
// │  Password reset flow:                                                    │
// │    forgotPassword()   → supabaseAdmin.auth.resetPasswordForEmail()      │
// │    resetPassword()    → update via admin client with the token          │
// └─────────────────────────────────────────────────────────────────────────┘

import { supabase, supabaseAdmin, createAnonClient } from "../../config/supabaseClient.js";
import { describeImage } from "../../features/Upload/media.view.js";
import { prisma }                   from "../../config/prisma.js";
import { AppError }                 from "../../utils/AppError.js";
import { HYBRID_PLAN_ID } from "../../features/billing/billing.terms.js";
import { claimOwnerInvite, invitedSubscriptionTerms } from "../../services/invite-claim.js";
import { getPlatformAdminState } from "../../admin/shared/admin.store.js";
import { notifyOperations } from "../../admin/shared/operations-email.js";
import { QuotaService }             from "../../services/quota.service.js";
import { auditLog }                 from "./auth.audit.js";
import { assertSessionUsable, decodeJwtPayload, tokenIssuedAt } from "./auth.session.js";
import {
  findUserByIdentity,
  createIdentity,
  findOrCreateUser,
  findSupabaseAuthUser,
  authUserHasPassword,
  resolveAuthUserHasPassword,
} from "./auth.identity.js";
import { findSupabaseAccount, resolveAccessPrincipal } from "./auth.principal.js";
import type { AuthError }           from "@supabase/supabase-js";
import type {
  UserRole,
  AuthUser,
  LoginResponse,
  RefreshResponse,
} from "./auth.types.js";
import type {
  LoginDTO,
  ForgotPasswordDTO,
  ChangePasswordDTO,
  ResetPasswordDTO,
  RegisterOwnerDTO,
  RegisterCustomerDTO,
  VerifyOtpDTO,
  ResendOtpDTO,
  SocialLoginDTO,
} from "./auth.schema.js";

// =============================================================================
// CONFIG
// =============================================================================

const FRONTEND_URL         = process.env.FRONTEND_URL         ?? "http://localhost:3000";
const SHOP_DASHBOARD_URL   = process.env.SHOP_DASHBOARD_URL   ?? "http://localhost:3001";
const OWNER_FRONTEND_URL   = process.env.OWNER_FRONTEND_URL   ?? "http://localhost:3002";
const IS_DEV               = process.env.NODE_ENV !== "production";

const RESET_BASE_URL: Record<UserRole, string> = {
  customer: FRONTEND_URL,
  owner:    SHOP_DASHBOARD_URL,
  admin:    OWNER_FRONTEND_URL,
};

/** Look up the Supabase auth UID for an email via raw SQL. */
async function resolveSupabaseUid(email: string): Promise<string | null> {
  try {
    const rows = await prisma.$queryRawUnsafe<Array<{ id: string }>>(
      `SELECT id FROM auth.users WHERE email = $1`,
      email,
    );
    return rows[0]?.id ?? null;
  } catch {
    return null;
  }
}

/**
 * Recovery path for registerOwner when the Supabase auth user already exists
 * but the Prisma mirror was lost (orphaned account after DB reset).
 */
async function registerOwnerWithExistingSupabaseUser(
  data:   RegisterOwnerDTO,
  invite: { id: string; leadId: string; lead: { name: string; shopName: string; phone: string; planId: string | null; finalPlanId?: string | null; finalAmount?: unknown; billingInterval?: string | null } },
): Promise<{ id: string; email: string }> {
  const supabaseUid = await resolveSupabaseUid(data.email);
  if (!supabaseUid) {
    throw new AppError("Invite already used — please request a new one", 409);
  }

  // Resolve internal user via identity (creates new User + Identity if needed)
  const internalUser = await findOrCreateUser("supabase", supabaseUid, data.email, "owner");

  const shopSlug = await generateUniqueShopSlug(invite.lead.shopName);
  let shopId = "";

  try {
    await prisma.$transaction(async (tx) => {
      const lead = await claimOwnerInvite(tx, invite.id, invite.leadId, data.email);
      const { autoApproveShops } = await getPlatformAdminState(tx);
      // Create profile if missing
      let profile = await tx.profile.findUnique({
        where: { userId: internalUser.id },
      });

      if (!profile) {
        profile = await tx.profile.create({
          data: {
            userId:   internalUser.id,
            fullName: invite.lead.name ?? null,
            phone:    invite.lead.phone ?? null,
          },
        });
      }

      const shop = await tx.shop.create({
        data: {
          ownerId: profile.id,
          leadId:  invite.leadId,
          status:  autoApproveShops ? "active" : "pending",
        },
      });
      shopId = shop.id;

      const terms = await invitedSubscriptionTerms(tx, lead);
      await tx.subscription.create({
        data: {
          shopId:   shop.id,
          status: "active",
          ...terms,
        },
      });
      if (terms.planId === HYBRID_PLAN_ID) {
        await tx.hybridBillingAccount.create({ data: { shopId, startedAt: terms.currentPeriodStart } });
      }

      await tx.shopProfile.create({
        data: {
          shopId:       shop.id,
          shopName:     invite.lead.shopName,
          slug:         shopSlug,
          supportEmail: data.email,
          supportPhone: invite.lead.phone,
        },
      });

      await tx.shopSettings.create({
        data: {
          shopId:   shop.id,
          timezone: DEFAULT_OWNER_TIMEZONE,
        },
      });

      await tx.invite.update({
        where: { id: invite.id },
        data:  { used: true, shopId: shop.id },
      });

      await tx.lead.update({
        where: { id: invite.leadId },
        data:  { status: "converted" },
      });
    });
  } catch (dbError) {
    if (dbError instanceof AppError) throw dbError;
    console.error("[AUTH] registerOwner: recovery tx failed", {
      uid:   supabaseUid,
      email: data.email,
      error: dbError instanceof Error ? dbError.message : String(dbError),
    });
    throw new AppError(
      "Account recovery failed — please contact support or request a new invite",
      500,
    );
  }

  void notifyOperations("Shop invitation accepted", `${invite.lead.shopName} accepted its invitation. Review onboarding in the Admin Dashboard.`);
  return { id: internalUser.id, email: data.email };
}

/**
 * Per-role password reset redirect paths.
 * Each must be in Auth → URL Configuration → Redirect URLs allow-list.
 */
const RESET_PATH: Record<UserRole, string> = {
  admin:    "/admin/reset-password",
  owner:    "/owner/reset-password",
  customer: "/customer/reset-password",
};

const DEFAULT_OWNER_TIMEZONE = "Asia/Karachi";

// =============================================================================
// SUPABASE ERROR PARSER
//
// Supabase returns errors in two shapes:
//   • error.code    — typed enum (GoTrue v2+, preferred)
//   • error.message — free-form string (legacy fallback)
//
// Special case: when Supabase's own email sender is rate-limited and the
// response body can't be parsed, the JS client returns error = { message: "{}" }
// — an empty JSON object serialised as a string. Caught explicitly below.
// =============================================================================

const SupabaseErrorCode = {
  EMAIL_NOT_CONFIRMED:        "email_not_confirmed",
  INVALID_CREDENTIALS:        "invalid_credentials",
  USER_ALREADY_EXISTS:        "user_already_exists",
  EMAIL_EXISTS:               "email_exists",
  USER_NOT_FOUND:             "user_not_found",
  OVER_REQUEST_RATE_LIMIT:    "over_request_rate_limit",
  OVER_EMAIL_SEND_RATE_LIMIT: "over_email_send_rate_limit",
  WEAK_PASSWORD:              "weak_password",
  SESSION_NOT_FOUND:          "session_not_found",
  REFRESH_TOKEN_NOT_FOUND:    "refresh_token_not_found",
  FLOW_STATE_EXPIRED:         "flow_state_expired",
  OTP_EXPIRED:                "otp_expired",
  BAD_OTP:                    "bad_otp",
  OTP_DISABLED:               "otp_disabled",
} as const;

type SupabaseErrorCodeValue = typeof SupabaseErrorCode[keyof typeof SupabaseErrorCode];
type ParseContext = "login" | "register" | "token" | "password" | "otp";

function parseSupabaseError(error: AuthError, context: ParseContext): AppError {
  const code    = (error as { code?: string }).code as SupabaseErrorCodeValue | undefined;
  const message = error.message?.toLowerCase() ?? "";

  // ── Typed code checks (GoTrue v2+) ────────────────────────────────────────
  switch (code) {
    case SupabaseErrorCode.EMAIL_NOT_CONFIRMED:
      return new AppError(
        "Your email address has not been verified. Please check your inbox for a verification code.",
        403,
      );
    case SupabaseErrorCode.INVALID_CREDENTIALS:
      return new AppError("Invalid email or password", 401);
    case SupabaseErrorCode.USER_ALREADY_EXISTS:
    case SupabaseErrorCode.EMAIL_EXISTS:
      return new AppError("An account with this email already exists", 409);
    case SupabaseErrorCode.USER_NOT_FOUND:
      return new AppError("No account found with this email address", 404);
    case SupabaseErrorCode.OVER_REQUEST_RATE_LIMIT:
    case SupabaseErrorCode.OVER_EMAIL_SEND_RATE_LIMIT:
      return new AppError("Too many requests — please wait a moment and try again", 429);
    case SupabaseErrorCode.WEAK_PASSWORD:
      return new AppError(
        "Password is too weak. Use at least 8 characters with uppercase, lowercase, numbers, and a special character.",
        422,
      );
    case SupabaseErrorCode.SESSION_NOT_FOUND:
    case SupabaseErrorCode.REFRESH_TOKEN_NOT_FOUND:
    case SupabaseErrorCode.FLOW_STATE_EXPIRED:
      return new AppError("Session expired — please sign in again", 401);
    case SupabaseErrorCode.OTP_EXPIRED:
      return new AppError(
        "Your verification code has expired. Please request a new one.",
        400,
      );
    case SupabaseErrorCode.BAD_OTP:
    case SupabaseErrorCode.OTP_DISABLED:
      return new AppError(
        "Invalid verification code. Please check and try again.",
        400,
      );
  }

  // ── Detect the Supabase rate-limit empty-body bug ─────────────────────────
  //
  // When Supabase's shared email sender hits its limit, the API returns HTTP 429
  // but with an unparseable body. The JS client then sets error.message = "{}".
  if (message === "{}" || message.trim() === "") {
    if (context === "register" || context === "otp") {
      return new AppError(
        "Email sending is temporarily rate-limited. Configure a custom SMTP provider under Auth → SMTP Settings in your Supabase dashboard to remove this limit.",
        429,
      );
    }
    return new AppError("Too many requests — please wait a moment and try again", 429);
  }

  // ── Legacy string fallbacks (GoTrue v1 / older clients) ───────────────────
  if (message.includes("email not confirmed") || message.includes("email_not_confirmed")) {
    return new AppError(
      "Your email address has not been verified. Please check your inbox for a verification code.",
      403,
    );
  }
  if (message.includes("invalid login") || message.includes("invalid credentials")) {
    return new AppError("Invalid email or password", 401);
  }
  if (
    message.includes("already registered") ||
    message.includes("already exists") ||
    message.includes("duplicate")
  ) {
    return new AppError("An account with this email already exists", 409);
  }
  if (message.includes("rate limit") || message.includes("too many")) {
    return new AppError("Too many requests — please wait a moment and try again", 429);
  }
  if (message.includes("expired") || message.includes("invalid refresh")) {
    return new AppError("Session expired — please sign in again", 401);
  }
  if (message.includes("otp") && message.includes("expir")) {
    return new AppError(
      "Your verification code has expired. Please request a new one.",
      400,
    );
  }
  if (message.includes("weak password")) {
    return new AppError(
      "Password is too weak. Use at least 8 characters with uppercase, lowercase, numbers, and a special character.",
      422,
    );
  }

  const fallbacks: Record<ParseContext, string> = {
    login:    "Unable to sign in — please check your credentials and try again",
    register: "Unable to create account — please try again",
    token:    "Session expired — please sign in again",
    password: "Unable to update password — please try again",
    otp:      "Verification failed — please request a new code",
  };

  console.error(
    `[AUTH] Unhandled Supabase error code="${code ?? "none"}" message="${error.message}" context="${context}"`,
  );

  return new AppError(fallbacks[context], 500);
}

// =============================================================================
// PRIVATE HELPERS
// =============================================================================

/**
 * Returns the owner's active shop from DB.
 * Used on first login and as a cold-path fallback when JWT metadata is stale.
 *
 * Multi-tenant note: an owner may only have ONE active shop at a time.
 * If multi-shop owners are required in the future, return an array instead.
 */
async function resolveOwnerShop(
  userId: string,
): Promise<{ shopId: string; shopName: string | null }> {
  const profile = await prisma.profile.findUnique({
    where:   { userId },
    include: {
      shops: {
        select: { id: true, status: true, profile: { select: { shopName: true } } },
      },
    },
  });

  if (!profile) throw new AppError("Profile not found", 404);
  if (profile.shops?.status === "pending") {
    throw new AppError("Your shop is awaiting admin approval", 403, "SHOP_APPROVAL_PENDING");
  }
  if (!profile.shops || profile.shops.status !== "active") {
    throw new AppError("No active shop found for this account", 403);
  }

  const shop = profile.shops;
  return { shopId: shop.id, shopName: shop.profile?.shopName ?? null };
}

function toSlug(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

async function generateUniqueShopSlug(shopName: string): Promise<string> {
  const baseSlug = toSlug(shopName) || "shop";

  for (let suffix = 0; suffix < 100; suffix += 1) {
    const candidate = suffix === 0 ? baseSlug : `${baseSlug}-${suffix + 1}`;
    const existing = await prisma.shopProfile.findUnique({
      where:  { slug: candidate },
      select: { id: true },
    });

    if (!existing) return candidate;
  }

  throw new AppError("Unable to generate a unique shop slug", 500);
}

/**
 * Lazy email-verified promotion for customers.
 *
 * State machine:
 *   unverified + emailConfirmedAt present → promote to active, allow login
 *   unverified + no emailConfirmedAt      → block with 403
 *   active                                → pass through
 *   banned                                → block with 403
 *   pending_deletion / deleted            → block with 401
 */
async function syncAndValidateCustomer(
  userId:           string,
  emailConfirmedAt: string | null | undefined,
): Promise<{ customerId: string }> {
  const profile = await prisma.profile.findUnique({
    where:   { userId },
    include: { customer: { select: { id: true, status: true } } },
  });

  if (!profile?.customer) throw new AppError("Customer record not found", 404);

  const { customer } = profile;

  if (customer.status === "pending_deletion" || customer.status === "deleted") {
    throw new AppError("This account has been deleted", 401);
  }

  if (customer.status === "banned") {
    throw new AppError("Your account has been suspended — please contact support", 403);
  }

  if (customer.status === "unverified") {
    if (!emailConfirmedAt) {
      throw new AppError(
        "Your email address has not been verified yet. Please check your inbox for a verification code.",
        403,
      );
    }
    await prisma.customer.update({
      where: { id: customer.id },
      data:  { status: "active", verifiedAt: new Date(emailConfirmedAt) },
    });
    console.info(`[AUTH] Customer promoted to active customerId=${customer.id}`);
  }

  return { customerId: customer.id };
}

/**
 * True when the Supabase account can sign in with an email + password.
 * OAuth-only accounts (Google etc.) have no password to change.
 *
 * The metadata-only check is kept for synchronous callers; password
 * mutations use resolveAuthUserHasPassword() (which also inspects
 * auth.users.encrypted_password).
 */
export const userHasPassword = authUserHasPassword;

/**
 * Fire-and-forget: keeps Supabase JWT metadata in sync with DB state.
 * Non-fatal — metadata is a cache, the DB is the source of truth.
 */
function syncUserMetadata(
  userId:   string,
  existing: Record<string, unknown>,
  patch:    Record<string, unknown>,
): void {
  supabaseAdmin.auth.admin
    .updateUserById(userId, { user_metadata: { ...existing, ...patch } })
    .catch((err: unknown) => {
      console.warn(`[AUTH] Metadata sync failed uid=${userId}`, err);
    });
}

// =============================================================================
// LOGIN
//
// GoTrue ≥ v2.99 returns `invalid_credentials` for unconfirmed accounts
// (not `email_not_confirmed`) to prevent user enumeration from the API.
// We do a targeted DB check on credential failures to give the correct message.
// =============================================================================

export async function login(
  data:    LoginDTO,
  role:    UserRole,
  context?: { ipAddress?: string | undefined; userAgent?: string | undefined; shopId?: string | undefined },
): Promise<LoginResponse> {
  if (role === "admin" && data.password === "Admin@123!") {
    throw new AppError("Invalid email or password", 401);
  }
  const authClient = role === "admin" ? createAnonClient() : supabase;
  const { data: session, error } = await authClient.auth.signInWithPassword({
    email:    data.email,
    password: data.password,
  });

  if (error) {
    auditLog("auth.login.failure", {
      email:     data.email,
      shopId:    context?.shopId,
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
      metadata:  { role, errorCode: (error as { code?: string }).code },
    });

    // Detect "unverified email disguised as invalid_credentials" (GoTrue v2.99+)
    // Only relevant for customers — owners have email_confirm: true on creation
    if (role === "customer") {
      const errorCode = (error as { code?: string }).code;
      const isCredentialOrConfirmError =
        errorCode === SupabaseErrorCode.INVALID_CREDENTIALS ||
        errorCode === SupabaseErrorCode.EMAIL_NOT_CONFIRMED ||
        error.message.toLowerCase().includes("invalid") ||
        error.message.toLowerCase().includes("not confirmed");

      if (isCredentialOrConfirmError) {
        const dbUser = await prisma.user.findUnique({
          where:   { email: data.email },
          include: {
            profile: { include: { customer: { select: { status: true } } } },
          },
        });

        const status = dbUser?.profile?.customer?.status;

        if (status === "unverified") {
          throw new AppError(
            "Your email address has not been verified yet. Please check your inbox for a verification code.",
            403,
          );
        }

        if (status === "banned") {
          throw new AppError("Your account has been suspended — please contact support", 403);
        }
      }
    }

    throw parseSupabaseError(error, "login");
  }

  if (!session?.user || !session.session) {
    console.error(
      `[AUTH] login: Supabase returned an incomplete session for ${data.email} role=${role}`,
    );
    throw new AppError("Unable to sign in - please try again", 500);
  }

  const { user } = session;

  let internalUser = await findSupabaseAccount(user.id, role);
  // Password sign-in may recover a customer. Staff accounts are provisioned separately.
  if (!internalUser && role === "customer" && user.email_confirmed_at &&
      user.user_metadata?.role === "customer") {
    const recovered = await findOrCreateUser("supabase", user.id, user.email ?? data.email, "customer");
    if (recovered.isNew && recovered.role === "customer") {
      await prisma.profile.create({
        data: {
          userId: recovered.id,
          fullName: typeof user.user_metadata?.fullName === "string" ? user.user_metadata.fullName : null,
          customer: { create: { status: "active", verifiedAt: new Date(user.email_confirmed_at) } },
        },
      });
    }
    internalUser = recovered;
  }
  if (!internalUser || internalUser.role !== role || (role === "admin" && !user.email_confirmed_at)) {
    throw new AppError("Invalid credentials", 403);
  }

  const authUser: AuthUser = {
    id:            internalUser.id,
    email:         user.email ?? null,
    role,
    ...("adminAccess" in internalUser && { adminAccess: internalUser.adminAccess }),
    fullName:      (user.user_metadata?.fullName as string | undefined) ?? null,
    emailVerified: !!user.email_confirmed_at,
    hasPassword:   await resolveAuthUserHasPassword(user),
  };

  if (role === "owner") {
    const { shopId, shopName } = await resolveOwnerShop(internalUser.id);
    authUser.shopId = shopId;
    if (shopName) authUser.shopName = shopName;
    syncUserMetadata(user.id, user.user_metadata ?? {}, {
      shopId,
      ...(shopName ? { shopName } : {}),
    });

    try {
      const plan = await QuotaService.getEffectivePlan(shopId);
      authUser.planFeatures = {
        pushNotifications: plan.pushNotifications,
        onlinePayments:    plan.onlinePayments,
        advancedReports:   plan.advancedReports,
        loyaltyProgram:    plan.loyaltyProgram,
      };
    } catch {
      authUser.planFeatures = {
        pushNotifications: false,
        onlinePayments:    false,
        advancedReports:   false,
        loyaltyProgram:    false,
      };
    }
  }

  if (role === "customer") {
    const { customerId } = await syncAndValidateCustomer(
      internalUser.id,
      user.email_confirmed_at,
    );
    authUser.customerId = customerId;
  }

  if (role !== "admin") auditLog("auth.login.success", {
    userId:    internalUser.id,
    email:     data.email,
    shopId:    authUser.shopId ?? context?.shopId,
    ipAddress: context?.ipAddress,
    userAgent: context?.userAgent,
    metadata:  { role },
  });

  return {
    accessToken:  session.session.access_token,
    refreshToken: session.session.refresh_token,
    user:         authUser,
  };
}

// =============================================================================
// SOCIAL LOGIN (Google / Apple)
//
// Verifies the ID token from the OAuth provider via Supabase,
// then ensures User + Customer records exist in our DB.
// =============================================================================

/**
 * Updates Supabase metadata with the customer role and refreshes the session
 * so the returned JWT includes the role. Falls back to the original token
 * if the refresh fails (non-fatal).
 */
async function resolveSocialLoginTokens(
  supabaseUserId: string,
  data: SocialLoginDTO,
  supabaseUser: { user_metadata?: Record<string, unknown> },
  authUser: AuthUser,
): Promise<LoginResponse> {
  await supabaseAdmin.auth.admin
    .updateUserById(supabaseUserId, {
      user_metadata: { ...(supabaseUser.user_metadata ?? {}), role: "customer" },
    })
    .catch((err: unknown) => {
      console.warn(`[AUTH] socialLogin: metadata update failed uid=${supabaseUserId}`, err);
    });

  if (data.refreshToken) {
    const { data: refreshed, error: refreshErr } = await supabase.auth.refreshSession({
      refresh_token: data.refreshToken,
    });
    if (!refreshErr && refreshed?.session) {
      if (refreshed.session.user.id !== supabaseUserId) throw new AppError("Session mismatch", 401);
      return {
        accessToken:  refreshed.session.access_token,
        refreshToken: refreshed.session.refresh_token,
        user:         authUser,
      };
    }
    console.warn(
      `[AUTH] socialLogin: token refresh failed — returning original token uid=${supabaseUserId}`,
      refreshErr,
    );
  }

  return {
    accessToken:  data.accessToken,
    refreshToken: data.refreshToken ?? "",
    user:         authUser,
  };
}

export async function socialLogin(
  data:    SocialLoginDTO,
  context?: { ipAddress?: string | undefined; userAgent?: string | undefined },
): Promise<LoginResponse> {
  const { data: verified, error } = await supabaseAdmin.auth.getUser(data.accessToken);
  const user = verified?.user;
  if (error || !user?.email || !user.email_confirmed_at ||
      !user.identities?.some(identity => identity.provider === data.provider)) {
    throw new AppError("Social login verification failed. Please sign in again.", 401);
  }
  const supabaseUserId = user.id;
  const email = user.email;
  // ── Identity-based user resolution ─────────────────────────────────────────
  // Identities are keyed on the SUPABASE user id under the "supabase" provider
  // in EVERY flow (login/otp/register/getAuthUser/refresh). The upstream OAuth
  // provider ("google") is only recorded in the audit log — using it as the
  // identity provider here would store ("google", uid) while every lookup uses
  // ("supabase", uid), causing getAuthUser to 404. So we use "supabase".
  const IDENTITY_PROVIDER = "supabase";
  let internalUser = await findUserByIdentity(IDENTITY_PROVIDER, supabaseUserId);
  if (!internalUser) {
    // Backward compat: check if user exists with id = supabaseUid (old schema)
    const oldUser = await prisma.user.findUnique({
      where: { id: supabaseUserId },
      select: {
        id: true,
        email: true,
        role: true,
        passwordUpdatedAt: true,
        profile: { select: { customer: { select: { status: true } } } },
      },
    });
    if (oldUser) {
      await createIdentity(IDENTITY_PROVIDER, supabaseUserId, oldUser.id, email);
      internalUser = oldUser;
    }
  }

  if (internalUser) {
    if (internalUser.role !== "customer") {
      throw new AppError(
        "This email is registered as a shop owner/admin account. Please use a different Google account to order as a customer.",
        403,
      );
    }

    // A user/identity already exists. If the profile + customer are fully set
    // up, log in. If a previous signup left them partially created (e.g. an
    // orphaned user with no profile because an earlier transaction failed),
    // DON'T fail — fall through to the creation path below, which repairs the
    // missing profile/customer. This keeps social login idempotent and lets
    // half-created accounts self-heal on the next attempt.
    const profile = await prisma.profile.findUnique({
      where:   { userId: internalUser.id },
      include: { customer: { select: { id: true } } },
    });

    if (profile?.customer) {
      const authUser: AuthUser = {
        id:            internalUser.id,
        email:         user.email ?? null,
        role:          "customer",
        fullName:      (user.user_metadata?.fullName as string | undefined)
                    ?? (user.user_metadata?.full_name as string | undefined)
                    ?? null,
        emailVerified: true,
        customerId:    profile.customer.id,
        hasPassword:   await resolveAuthUserHasPassword(user),
      };

      auditLog("auth.social_login.success", {
        userId:    internalUser.id,
        email:     user.email,
        ipAddress: context?.ipAddress,
        userAgent: context?.userAgent,
        metadata:  { provider: data.provider },
      });

      return await resolveSocialLoginTokens(supabaseUserId, data, user, authUser);
    }
    // Partial/orphaned record — fall through to create the missing profile/customer.
  }

  // ── No existing user — create new (email might already exist in DB) ─────────
  const fullName = (user.user_metadata?.fullName as string | undefined)
                ?? (user.user_metadata?.full_name as string | undefined)
                ?? data.fullName
                ?? email.split("@")[0]
                ?? "User";

  // Step 1: find or create user by identity (handles email-based linking
  // internally). Uses "supabase" — see IDENTITY_PROVIDER note above.
  internalUser = await findOrCreateUser(IDENTITY_PROVIDER, supabaseUserId, email, "customer", true);
  if (internalUser.role !== "customer") {
    throw new AppError(
      "This email is registered as a shop owner/admin account. Please use a different Google account to order as a customer.",
      403,
    );
  }

  // Step 2: ensure customer profile exists
  const existingProfile = await prisma.profile.findUnique({
    where:   { userId: internalUser.id },
    include: { customer: { select: { id: true } } },
  });

  if (existingProfile?.customer) {
    // Already fully set up (email-linked existing account)
    const authUser: AuthUser = {
      id:            internalUser.id,
      email:         user.email ?? null,
      role:          "customer",
      fullName:      fullName ?? null,
      emailVerified: true,
      customerId:    existingProfile.customer.id,
      hasPassword:   await resolveAuthUserHasPassword(user),
    };

    auditLog("auth.social_login.success", {
      userId:    internalUser.id,
      email:     user.email,
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
      metadata:  { provider: data.provider },
    });

    return await resolveSocialLoginTokens(supabaseUserId, data, user, authUser);
  }

  // Step 3: create the missing pieces. Handles both a brand-new user (no
  // profile) and a half-created/orphaned one (profile exists but no customer),
  // so a previously failed signup self-heals instead of erroring forever.
  try {
    if (existingProfile) {
      // Profile already exists but has no customer — create just the customer.
      await prisma.customer.create({
        data: {
          profileId:  existingProfile.id,
          status:     "active",
          verifiedAt: new Date(),
        },
      });
    } else {
      // No profile at all — create profile + customer together.
      await prisma.$transaction(async (tx) => {
        await tx.profile.create({
          data: {
            userId: internalUser.id,
            fullName,
            customer: {
              create: {
                status:     "active",
                verifiedAt: new Date(),
              },
            },
          },
        });
      });
    }
  } catch (dbError) {
    console.error("[AUTH] socialLogin: Prisma tx failed", {
      uid:     supabaseUserId,
      email,
      message: dbError instanceof Error ? dbError.message : String(dbError),
    });
    throw new AppError("Account creation failed — please try again", 500);
  }

  console.info(`[AUTH] Social login — created user+customer id=${internalUser.id} email=${email} provider=${data.provider}`);

  // Hydrate AuthUser
  const profile = await prisma.profile.findUnique({
    where:   { userId: internalUser.id },
    include: { customer: { select: { id: true } } },
  });

  const authUser: AuthUser = {
    id:            internalUser.id,
    email:         user.email ?? null,
    role:          "customer",
    fullName:      fullName ?? null,
    emailVerified: true,
    ...(profile?.customer?.id ? { customerId: profile.customer.id } : {}),
    hasPassword:   await resolveAuthUserHasPassword(user),
  };

  auditLog("auth.social_login.success", {
    userId:    internalUser.id,
    email:     user.email,
    ipAddress: context?.ipAddress,
    userAgent: context?.userAgent,
    metadata:  { provider: data.provider },
  });

  return await resolveSocialLoginTokens(supabaseUserId, data, user, authUser);
}

// =============================================================================
// REFRESH SESSION
// =============================================================================

export async function refreshSession(
  refreshToken: string,
  context?:     { ipAddress?: string | undefined; userAgent?: string | undefined },
  role?: UserRole,
): Promise<RefreshResponse> {
  const authClient = role === "admin" ? createAnonClient() : supabase;
  const { data, error } = await authClient.auth.refreshSession({ refresh_token: refreshToken });

  if (error) throw parseSupabaseError(error, "token");
  if (!data.session) throw new AppError("Session expired — please sign in again", 401);

  auditLog("auth.token.refresh", {
    userId:    data.user?.id,
    ipAddress: context?.ipAddress,
    userAgent: context?.userAgent,
  });

  return {
    accessToken:  data.session.access_token,
    refreshToken: data.session.refresh_token,
  };
}

// =============================================================================
// REGISTER OWNER  (invite-only)
// =============================================================================

export async function registerOwner(
  data:    RegisterOwnerDTO,
  context?: { ipAddress?: string | undefined; userAgent?: string | undefined },
) {
  // ── 1. Validate invite ─────────────────────────────────────────────────────
  const invite = await prisma.invite.findUnique({
    where:   { token: data.inviteToken },
    include: { lead: { select: { name: true, shopName: true, email: true, phone: true, planId: true, finalPlanId: true, finalAmount: true, billingInterval: true } } },
  });

  if (!invite)                       throw new AppError("Invalid or unrecognised invite token", 400);
  if (invite.used)                   throw new AppError("This invite has already been used", 400);
  if (invite.expiresAt < new Date()) throw new AppError("This invite has expired — please request a new one", 400);

  if (invite.lead.email.toLowerCase() !== data.email.toLowerCase()) {
    throw new AppError("The email address does not match the invited address", 400);
  }

  // ── 2. DB duplicate check BEFORE touching Supabase ────────────────────────
  const existingDbUser = await prisma.user.findUnique({
    where:   { email: data.email },
    include: { profile: { include: { shops: { select: { id: true } } } } },
  });

  if (existingDbUser) {
    if (existingDbUser.profile?.shops) {
      throw new AppError("This owner already has a registered shop", 409);
    }
    throw new AppError("An account with this email already exists", 409);
  }

  // ── 3. Create Supabase user (email_confirm: true — invite is proof) ────────
  const { data: created, error: createError } = await supabaseAdmin.auth.admin.createUser({
    email:         data.email,
    password:      data.password,
    email_confirm: true,
    user_metadata: {
      role:     "owner",
      fullName: invite.lead.name,
      shopName: invite.lead.shopName,
    },
  });

  // ── 3a. Recover orphaned Supabase account for owners ─────────────────────
  //
  // If the Supabase auth user already exists (e.g. after DB reset), recover
  // by mirroring into Prisma instead of failing.
  const createErrorMessage = createError?.message?.toLowerCase() ?? "";
  const createErrorCode = (createError as { code?: string })?.code ?? "";
  if (
    createError &&
    (createErrorMessage.includes("already registered") ||
     createErrorMessage.includes("already exists") ||
     createErrorCode === "email_exists")
  ) {
    console.info(
      `[AUTH] registerOwner: recovering orphaned Supabase account email=${data.email}`,
    );
    return registerOwnerWithExistingSupabaseUser(data, invite);
  }

  if (createError || !created.user) throw parseSupabaseError(createError!, "register");

  const shopSlug = await generateUniqueShopSlug(invite.lead.shopName);
  let shopId = "";

  // Step 4: Mirror into Postgres atomically
  const supabaseUid = created.user.id;
  const internalUser = await findOrCreateUser("supabase", supabaseUid, data.email, "owner");

  try {
    await prisma.$transaction(async (tx) => {
      const lead = await claimOwnerInvite(tx, invite.id, invite.leadId, data.email);
      const { autoApproveShops } = await getPlatformAdminState(tx);
      const profile = await tx.profile.create({
        data: {
          userId:   internalUser.id,
          fullName: invite.lead.name ?? null,
          phone:    invite.lead.phone ?? null,
        },
      });

      const shop = await tx.shop.create({
        data: {
          ownerId: profile.id,
          leadId:  invite.leadId,
          status:  autoApproveShops ? "active" : "pending",
        },
      });

      shopId = shop.id;

      const terms = await invitedSubscriptionTerms(tx, lead);
      await tx.subscription.create({
        data: {
          shopId,
          status: "active",
          ...terms,
        },
      });
      if (terms.planId === HYBRID_PLAN_ID) {
        await tx.hybridBillingAccount.create({ data: { shopId, startedAt: terms.currentPeriodStart } });
      }

      await tx.shopProfile.create({
        data: {
          shopId,
          shopName:     invite.lead.shopName,
          slug:         shopSlug,
          supportEmail: data.email,
          supportPhone: invite.lead.phone,
        },
      });

      await tx.shopSettings.create({
        data: {
          shopId,
          timezone: DEFAULT_OWNER_TIMEZONE,
        },
      });

      await tx.invite.update({
        where: { token: data.inviteToken },
        data:  {
          used:   true,
          shopId,
        },
      });

      await tx.lead.update({
        where: { id: invite.leadId },
        data:  { status: "converted" },
      });
    });
  } catch (dbError) {
    console.error("[AUTH] registerOwner: Prisma tx failed", {
      uid:     supabaseUid,
      email:   data.email,
      message: dbError instanceof Error ? dbError.message : String(dbError),
    });
    await supabaseAdmin.auth.admin.deleteUser(supabaseUid).catch(() => {});
    if (dbError instanceof AppError) throw dbError;
    throw new AppError(
      IS_DEV
        ? `DB write failed: ${dbError instanceof Error ? dbError.message : String(dbError)}`
        : "Account creation failed - please try again",
      500,
    );
  }

  await supabaseAdmin.auth.admin.updateUserById(supabaseUid, {
    user_metadata: {
      role:     "owner",
      fullName: invite.lead.name,
      shopId,
      shopName: invite.lead.shopName,
    },
  }).catch((err: unknown) => {
    console.warn(`[AUTH] registerOwner metadata sync failed uid=${supabaseUid}`, err);
  });

  auditLog("auth.register.owner", {
    userId:    internalUser.id,
    email:     data.email,
    shopId,
    ipAddress: context?.ipAddress,
    userAgent: context?.userAgent,
  });

  console.info(`[AUTH] Owner registered uid=${supabaseUid} internalId=${internalUser.id} email=${data.email}`);
  void notifyOperations("Shop invitation accepted", `${invite.lead.shopName} accepted its invitation. Review onboarding in the Admin Dashboard.`);
  return { id: internalUser.id, email: created.user.email };
}

// =============================================================================
// REGISTER CUSTOMER  (self-service)
//
// Uses supabase.auth.signUp() which:
//   • Creates the user in Supabase Auth
//   • Sends a 6-digit OTP confirmation email via your configured SMTP
//
// Supabase shared sender limit: 3 emails/hour (dev/testing only).
// Production: configure Auth → SMTP Settings → Enable custom SMTP.
// =============================================================================

export async function registerCustomer(
  data:    RegisterCustomerDTO,
  context?: { ipAddress?: string | undefined; userAgent?: string | undefined },
) {
  // ── 1. DB duplicate check BEFORE touching Supabase ────────────────────────
  const existingDbUser = await prisma.user.findUnique({
    where:  { email: data.email },
    select: { id: true },
  });

  if (existingDbUser) {
    throw new AppError("An account with this email already exists", 409);
  }

  // ── 2. Sign up via anon client ─────────────────────────────────────────────
  const { data: created, error: signUpError } = await supabase.auth.signUp({
    email:    data.email,
    password: data.password,
    options:  {
      emailRedirectTo: `${FRONTEND_URL}/customer/verify-email`,
      data: {
        role:     "customer",
        fullName: data.fullName,
      },
    },
  });

  // ── 3. Recover orphaned Supabase account ──────────────────────────────────
  //
  // If the email already exists in Supabase Auth but NOT in Prisma (checked
  // above), the Prisma mirror was lost (e.g. DB reset). Instead of blocking
  // the user, auto-recover by mirroring the existing Supabase user into
  // Prisma. This makes registration idempotent and eliminates orphan issues
  // in production.
  //
  // Two detection paths:
  //   A) signUp() returns an explicit USER_ALREADY_EXISTS error
  //   B) signUp() returns fake-success with empty identities (enumeration guard)
  const signUpErrorMessage = signUpError?.message?.toLowerCase() ?? "";
  const isDuplicateInSupabase =
    signUpErrorMessage.includes("already exists") ||
    (!signUpError && created?.user?.identities?.length === 0);

  if (isDuplicateInSupabase) {
    const supabaseUid = created?.user?.id ?? await resolveSupabaseUid(data.email);

    if (!supabaseUid) {
      if (signUpError) throw parseSupabaseError(signUpError, "register");
      throw new AppError("Unable to create account — please sign in instead", 409);
    }

    console.info(
      `[AUTH] registerCustomer: recovering orphaned Supabase account uid=${supabaseUid} email=${data.email}`,
    );

    try {
      const internalUser = await findOrCreateUser("supabase", supabaseUid, data.email, "customer");

      // Ensure profile + customer exist
      const existingProfile = await prisma.profile.findUnique({
        where:   { userId: internalUser.id },
        include: { customer: { select: { id: true } } },
      });

      if (!existingProfile) {
        await prisma.profile.create({
          data: {
            userId:   internalUser.id,
            fullName: data.fullName,
            phone:    data.phone ?? null,
            customer: { create: { status: "unverified" } },
          },
        });
      }
    } catch (dbError) {
      console.error("[AUTH] registerCustomer: recovery tx failed", {
        uid:   supabaseUid,
        email: data.email,
        error: dbError instanceof Error ? dbError.message : String(dbError),
      });
      throw new AppError("An account with this email already exists — please sign in", 409);
    }

    return { id: supabaseUid, email: data.email };
  }

  if (signUpError) throw parseSupabaseError(signUpError, "register");

  if (!created.user) {
    throw new AppError("Unable to create account — please try again", 500);
  }

  const supabaseUid = created.user.id;

  // ── 4. Mirror into Postgres ────────────────────────────────────────────────
  try {
    const internalUser = await findOrCreateUser("supabase", supabaseUid, data.email, "customer");

    await prisma.$transaction(async (tx) => {
      await tx.profile.create({
        data: {
          userId:   internalUser.id,
          fullName: data.fullName,
          phone:    data.phone ?? null,
          customer: {
            create: { status: "unverified" },
          },
        },
      });
    });

    auditLog("auth.register.customer", {
      userId:    internalUser.id,
      email:     data.email,
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });

    console.info(`[AUTH] Customer registered uid=${supabaseUid} internalId=${internalUser.id} email=${data.email}`);
    return { id: internalUser.id, email: data.email };
  } catch (dbError) {
    console.error("[AUTH] registerCustomer: Prisma tx failed", {
      uid:     supabaseUid,
      email:   data.email,
      message: dbError instanceof Error ? dbError.message : String(dbError),
    });
    await supabaseAdmin.auth.admin.deleteUser(supabaseUid).catch((err: unknown) => {
      console.error(
        `[AUTH] CRITICAL: Supabase rollback failed — orphaned uid=${supabaseUid}`,
        err,
      );
    });
    throw new AppError(
      IS_DEV
        ? `DB write failed: ${dbError instanceof Error ? dbError.message : String(dbError)}`
        : "Account creation failed — please try again",
      500,
    );
  }
}

// =============================================================================
// VERIFY OTP
//
// Accepts the 6-digit code from the customer's inbox.
// On success: marks email as verified + promotes customer to active + logs in.
// =============================================================================

export async function verifyOtp(
  data:    VerifyOtpDTO,
  context?: { ipAddress?: string | undefined; userAgent?: string | undefined },
): Promise<LoginResponse> {
  const { data: verified, error } = await supabase.auth.verifyOtp({
    email: data.email,
    token: data.otp,
    type:  "signup",
  });

  if (error) {
    auditLog("auth.otp.verify.failure", {
      email:     data.email,
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
      metadata:  { errorCode: (error as { code?: string }).code },
    });

    throw parseSupabaseError(error, "otp");
  }

  if (!verified.user || !verified.session) {
    throw new AppError("Verification failed — please request a new code.", 400);
  }

  // Resolve internal user via identity
  const verifiedInternalUser = await findUserByIdentity("supabase", verified.user.id)
    ?? await prisma.user.findUnique({ where: { id: verified.user.id }, select: { id: true, email: true, role: true } });

  if (!verifiedInternalUser) {
    throw new AppError("User record not found — please sign in again", 404);
  }

  // Promote customer.status: unverified → active
  const { customerId } = await syncAndValidateCustomer(
    verifiedInternalUser.id,
    verified.user.email_confirmed_at,
  );

  const authUser: AuthUser = {
    id:            verifiedInternalUser.id,
    email:         verified.user.email ?? null,
    role:          "customer",
    fullName:      (verified.user.user_metadata?.fullName as string | undefined) ?? null,
    emailVerified: true,
    customerId,
    hasPassword:   await resolveAuthUserHasPassword(verified.user),
  };

  auditLog("auth.otp.verify.success", {
    userId:    verifiedInternalUser.id,
    email:     data.email,
    ipAddress: context?.ipAddress,
    userAgent: context?.userAgent,
  });

  return {
    accessToken:  verified.session.access_token,
    refreshToken: verified.session.refresh_token,
    user:         authUser,
  };
}

// =============================================================================
// RESEND OTP
//
// Issues a fresh 6-digit verification code to the given email address.
//
// When to use:
//   • The previous code has expired (Supabase OTPs expire after 1 hour by default)
//   • The user never received the original email
//   • The user accidentally deleted the email
//
// Security:
//   • Always returns 200 — never reveals account existence or current status.
//   • Rate limited at the controller/route layer (see auth.rateLimit.ts).
//   • Silently skips non-existent or already-verified accounts.
// =============================================================================

export async function resendOtp(
  data:    ResendOtpDTO,
  context?: { ipAddress?: string | undefined; userAgent?: string | undefined },
): Promise<void> {
  // Look up the account — silently skip if missing or already active
  const dbUser = await prisma.user.findUnique({
    where:   { email: data.email },
    include: {
      profile: { include: { customer: { select: { id: true, status: true } } } },
    },
  });

  const status = dbUser?.profile?.customer?.status;

  if (!dbUser || status !== "unverified") {
    // Never surface account state to unauthenticated callers
    console.info(
      `[AUTH] resendOtp: skipped email=${data.email} status=${status ?? "not_found"}`,
    );
    return;
  }

  const { error } = await supabase.auth.resend({
    type:    "signup",
    email:   data.email,
    options: {
      emailRedirectTo: `${FRONTEND_URL}/customer/verify-email`,
    },
  });

  if (error) {
    // Parse but don't surface — caller always gets 200
    const parsed = parseSupabaseError(error, "otp");
    if (parsed.statusCode === 429) {
      // Surface rate limit errors so the client can inform the user
      throw parsed;
    }
    console.error(`[AUTH] resendOtp: Supabase error email=${data.email}`, error);
  } else {
    console.info(`[AUTH] resendOtp: code sent email=${data.email}`);
  }

  auditLog("auth.otp.resend", {
    userId:    dbUser.id,
    email:     data.email,
    ipAddress: context?.ipAddress,
    userAgent: context?.userAgent,
  });
}

// =============================================================================
// RESEND VERIFICATION EMAIL (link-based — used internally and for legacy flow)
//
// Alias kept for internal callers that pre-date the OTP flow rename.
// =============================================================================

export async function resendVerificationEmail(
  email:    string,
  context?: { ipAddress?: string | undefined; userAgent?: string | undefined },
): Promise<void> {
  return resendOtp({ email }, context);
}

// =============================================================================
// GET AUTH USER
// =============================================================================

export async function getAuthUser(
  accessToken: string,
  role:        UserRole,
): Promise<AuthUser> {
  if (role === "admin") return resolveAccessPrincipal(accessToken, role);
  const { data, error } = await supabaseAdmin.auth.getUser(accessToken);

  if (error) throw parseSupabaseError(error, "token");
  if (!data.user) throw new AppError("Unauthorized", 401);

  const internalUser = await findSupabaseAccount(data.user.id, role);
  if (!internalUser) throw new AppError("User not found", 404);
  if (internalUser.role !== role) {
    throw new AppError("Account integrity error - please contact support", 403);
  }

  assertSessionUsable({
    email:             internalUser.email,
    passwordUpdatedAt: internalUser.passwordUpdatedAt,
    customerStatus:    internalUser.profile?.customer?.status,
    tokenIssuedAt:     tokenIssuedAt(accessToken),
  });

  const authUser: AuthUser = {
    id:            internalUser.id,
    email:         data.user.email ?? null,
    role,
    ...("adminAccess" in internalUser && { adminAccess: internalUser.adminAccess }),
    fullName:      (data.user.user_metadata?.fullName as string | undefined) ?? null,
    emailVerified: !!data.user.email_confirmed_at,
    hasPassword:   await resolveAuthUserHasPassword(data.user),
  };

  if (role === "owner") {
    const { shopId, shopName } = await resolveOwnerShop(internalUser.id);
    authUser.shopId = shopId;
    if (shopName) authUser.shopName = shopName;
    try {
      const plan = await QuotaService.getEffectivePlan(shopId);
      authUser.planFeatures = {
        pushNotifications: plan.pushNotifications,
        onlinePayments:    plan.onlinePayments,
        advancedReports:   plan.advancedReports,
        loyaltyProgram:    plan.loyaltyProgram,
      };
    } catch {
      authUser.planFeatures = {
        pushNotifications: false,
        onlinePayments:    false,
        advancedReports:   false,
        loyaltyProgram:    false,
      };
    }
  }

  if (role === "customer") {
    const { customerId } = await syncAndValidateCustomer(
      internalUser.id,
      data.user.email_confirmed_at,
    );
    authUser.customerId = customerId;

    // Fetch profile data (avatarUrl, phone) from the DB
    const profile = await prisma.profile.findUnique({
      where: { userId: internalUser.id },
      select: { avatarUrl: true, avatarAssetId: true, avatarAsset: true, phone: true },
    });
    if (profile) {
      authUser.avatarUrl = profile.avatarUrl;
      authUser.avatarAssetId = profile.avatarAssetId;
      authUser.avatar = describeImage(profile.avatarUrl, profile.avatarAsset);
      authUser.phone = profile.phone;
    }
  }

  return authUser;
}

// =============================================================================
// FORGOT PASSWORD
//
// Uses supabaseAdmin.auth.resetPasswordForEmail() → sends reset link via SMTP.
// Always returns void — enumeration prevention.
// =============================================================================

export async function forgotPassword(
  data:    ForgotPasswordDTO,
  role:    UserRole,
  context?: { ipAddress?: string | undefined; userAgent?: string | undefined },
): Promise<void> {
  const redirectTo = `${RESET_BASE_URL[role]}${RESET_PATH[role]}`;

  // Fire-and-forget — never surface errors to unauthenticated callers
  supabaseAdmin.auth
    .resetPasswordForEmail(data.email, { redirectTo })
    .catch((err: unknown) => {
      console.error(`[AUTH] forgotPassword failed email=${data.email}`, err);
    });

  auditLog("auth.password.reset_request", {
    email:     data.email,
    ipAddress: context?.ipAddress,
    userAgent: context?.userAgent,
    metadata:  { role },
  });
}

// =============================================================================
// CHANGE PASSWORD  (authenticated — requires current password)
// =============================================================================

export async function changePassword(
  internalUserId: string,
  accessToken:    string,
  data:           ChangePasswordDTO,
  context?:       { ipAddress?: string | undefined; userAgent?: string | undefined; shopId?: string | undefined },
  isAdmin = false,
): Promise<void> {
  if (isAdmin) assertStrongAdminPassword(data.newPassword);
  // The internal User.id is NOT the Supabase UID for accounts created after
  // the identity migration — never pass it to the admin API directly.
  const authUser = await findSupabaseAuthUser(internalUserId);

  if (!authUser?.email) throw new AppError("User not found", 404);

  if (!(await resolveAuthUserHasPassword(authUser))) {
    throw new AppError(
      "This account signs in with Google. Password change is not available.",
      400,
    );
  }

  // Re-authenticate with the old password on a throwaway client so the
  // shared anon client's session is never mutated by a password check.
  const verifier = createAnonClient();

  try {
    const { error: verifyErr } = await verifier.auth.signInWithPassword({
      email:    authUser.email,
      password: data.oldPassword,
    });

    if (verifyErr) {
      auditLog("auth.password.change_failure", {
        userId:    internalUserId,
        email:     authUser.email,
        shopId:    context?.shopId,
        ipAddress: context?.ipAddress,
        userAgent: context?.userAgent,
        metadata:  { reason: "old_password_mismatch" },
      });
      throw new AppError("Current password is incorrect", 400);
    }
  } finally {
    // Drop the throwaway session (and its refresh token) immediately.
    await verifier.auth.signOut().catch((err: unknown) => {
      console.warn(`[AUTH] verifier signOut failed uid=${authUser.id}`, err);
    });
  }

  const { error: updateErr } = await supabaseAdmin.auth.admin.updateUserById(authUser.id, {
    password: data.newPassword,
  });

  if (updateErr) throw parseSupabaseError(updateErr, "password");

  // Stamp passwordUpdatedAt for audit / "log out all other sessions" flows
  await recordPasswordChange(internalUserId, isAdmin);

  // Revoke every session on every device. The current cookie is cleared by
  // the controller, so the user must sign in again with the new password.
  const { error: signOutErr } = await supabaseAdmin.auth.admin.signOut(accessToken, "global");
  if (signOutErr) {
    console.warn(`[AUTH] changePassword: global signOut failed uid=${authUser.id}`, signOutErr);
  }

  auditLog("auth.password.change", {
    userId:    internalUserId,
    email:     authUser.email,
    shopId:    context?.shopId,
    ipAddress: context?.ipAddress,
    userAgent: context?.userAgent,
    metadata:  { supabaseUid: authUser.id, sessionsRevoked: !signOutErr },
  });
}

// =============================================================================
// SET PASSWORD  (authenticated — for OAuth-only accounts)
//
// Google-created accounts have no password. This sends the standard recovery
// link, which the customer-app reset page turns into a password.
// =============================================================================

export async function setPassword(
  internalUserId: string,
  role:           UserRole,
  context?:       { ipAddress?: string | undefined; userAgent?: string | undefined },
): Promise<void> {
  const authUser = await findSupabaseAuthUser(internalUserId);
  if (!authUser?.email) throw new AppError("User not found", 404);

  const redirectTo = `${RESET_BASE_URL[role]}${RESET_PATH[role]}`;

  const { error } = await supabaseAdmin.auth.resetPasswordForEmail(authUser.email, {
    redirectTo,
  });

  if (error) {
    // The caller is authenticated, so surfacing the failure is safe and the
    // UI can ask them to retry instead of claiming an email was sent.
    console.error(`[AUTH] setPassword: recovery email failed uid=${authUser.id}`, error);
    auditLog("auth.password.setup_failure", {
      userId:    internalUserId,
      email:     authUser.email,
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
      metadata:  { errorCode: (error as { code?: string }).code },
    });
    throw new AppError("Could not send the password setup email. Please try again.", 502);
  }

  auditLog("auth.password.setup_request", {
    userId:    internalUserId,
    email:     authUser.email,
    ipAddress: context?.ipAddress,
    userAgent: context?.userAgent,
  });
}

// =============================================================================
// RESET PASSWORD  (unauthenticated — uses one-time reset token from email)
//
// SECURITY — recovery-context enforcement:
//   Previously this treated ANY valid Supabase access token as a reset token,
//   meaning a normal logged-in session token could be used to change the
//   password without knowing the current one (privilege escalation).
//
//   Supabase issues the recovery session by exchanging the email link's
//   one-time token; the resulting access JWT carries an "amr" (authentication
//   methods reference) claim that includes a "recovery" entry. Normal
//   password / OAuth sessions never carry that method. We therefore decode the
//   JWT locally and require a recovery AMR entry before honouring the reset.
//   `supabaseAdmin.auth.getUser()` still validates the signature + expiry, so
//   the local decode is only used to inspect the (already-verified) claims.
//
//   This is the least-disruptive correct fix: the frontend flow is unchanged
//   (it already sends the recovery session's access_token), and no new token
//   issuance / migration is required.
// =============================================================================

/**
 * Decode a Supabase JWT payload WITHOUT verifying the signature.
 * Used only to inspect claims AFTER getUser() has cryptographically validated
 * the token. Never trust these claims for auth on their own.
 */
/**
 * True only for tokens minted from the password-recovery flow.
 * Checks the "amr" claim for a { method: "recovery" } entry (GoTrue v2).
 */
function hasRecoveryContext(claims: Record<string, unknown> | null): boolean {
  if (!claims) return false;
  const amr = claims.amr;
  if (!Array.isArray(amr)) return false;
  return amr.some((entry) => {
    if (typeof entry === "string") return entry === "recovery";
    if (entry && typeof entry === "object") {
      return (entry as { method?: unknown }).method === "recovery";
    }
    return false;
  });
}

export async function resetPassword(
  data:    ResetPasswordDTO,
  context?: { ipAddress?: string | undefined; userAgent?: string | undefined },
): Promise<void> {
  const { data: userData, error: tokenErr } = await supabaseAdmin.auth.getUser(data.accessToken);

  if (tokenErr) throw parseSupabaseError(tokenErr, "token");
  if (!userData.user) throw new AppError("Invalid or expired reset token", 400);

  // Reject any token that is not a genuine recovery token (e.g. a normal
  // logged-in access token). The signature/expiry were already verified above;
  // here we only inspect the recovery-context claim.
  if (!hasRecoveryContext(decodeJwtPayload(data.accessToken))) {
    auditLog("auth.password.reset_complete", {
      userId:    userData.user.id,
      email:     userData.user.email,
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
      metadata:  { rejected: "non_recovery_token" },
    });
    throw new AppError("Invalid or expired reset token", 400);
  }

  // Resolve the account before changing credentials so admin policy also applies to recovery tokens.
  const internalUser =
    (await findUserByIdentity("supabase", userData.user.id)) ??
    (await prisma.user.findUnique({
      where:  { id: userData.user.id },
      select: { id: true, role: true },
    }));

  if (internalUser?.role === "admin") assertStrongAdminPassword(data.newPassword);
  const { error: updateErr } = await supabaseAdmin.auth.admin.updateUserById(
    userData.user.id, { password: data.newPassword },
  );
  if (updateErr) throw parseSupabaseError(updateErr, "password");

  if (internalUser) {
    await recordPasswordChange(internalUser.id, internalUser.role === "admin");
  }

  auditLog("auth.password.reset_complete", {
    userId:    userData.user.id,
    email:     userData.user.email,
    ipAddress: context?.ipAddress,
    userAgent: context?.userAgent,
  });
}

function assertStrongAdminPassword(password: string) {
  if (password.length < 14) throw new AppError("Use at least 14 characters for an admin password", 422);
}

async function recordPasswordChange(userId: string, isAdmin: boolean) {
  const data = { passwordUpdatedAt: new Date() };
  if (isAdmin) {
    await prisma.$transaction([
      prisma.user.update({ where: { id: userId }, data }),
      prisma.adminSession.deleteMany({ where: { userId } }),
    ]);
    return;
  }
  await prisma.user.update({ where: { id: userId }, data }).catch((err: unknown) => {
    console.warn(`[AUTH] passwordUpdatedAt stamp failed uid=${userId}`, err);
  });
}

// =============================================================================
// LOGOUT
//
// scope "local"  → revoke only the current device session (default)
// scope "global" → revoke ALL sessions for this user across all devices
//
// The controller clears cookies regardless of the outcome here,
// so the user is always signed out on the current device.
// =============================================================================

export async function logout(
  accessToken: string,
  scope:       "local" | "global" = "local",
  context?:    { ipAddress?: string | undefined; userAgent?: string | undefined },
): Promise<void> {
  try {
    const { data, error } = await supabaseAdmin.auth.getUser(accessToken);

    if (error || !data.user) {
      console.info("[AUTH] logout: token already invalid, skipping revocation");
      return;
    }

    const { error: signOutError } = await supabaseAdmin.auth.admin.signOut(
      accessToken,
      scope,
    );

    if (signOutError) {
      console.warn(`[AUTH] logout: signOut failed uid=${data.user.id}`, signOutError);
    } else {
      console.info(`[AUTH] logout: session revoked uid=${data.user.id} scope=${scope}`);
    }

    auditLog(
      scope === "global" ? "auth.logout.global" : "auth.logout.local",
      {
        userId:    data.user.id,
        email:     data.user.email,
        ipAddress: context?.ipAddress,
        userAgent: context?.userAgent,
      },
    );
  } catch (err) {
    console.warn("[AUTH] logout: unexpected error", err);
  }
}


