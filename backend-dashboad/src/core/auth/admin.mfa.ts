import { createAnonClient, supabaseAdmin } from "../../config/supabaseClient.js";
import { AppError } from "../../utils/AppError.js";
import { auditLog, type AuditContext } from "./auth.audit.js";
import { findSupabaseAccount, resolveAccessPrincipal } from "./auth.principal.js";
import { assertSessionUsable, authMethodTimestamp, signedInWithin } from "./auth.session.js";
import { ADMIN_MFA_PENDING_MS, openAdminSession, renewAdminMfa, verifiedAdminSessionId } from "./admin.session.js";

async function pendingAdmin(token: string | undefined) {
  const expired = new AppError("Sign in again to continue with your authenticator", 401, "ADMIN_MFA_EXPIRED");
  if (!token) throw expired;
  const { data, error } = await supabaseAdmin.auth.getUser(token);
  if (error || !data.user?.email_confirmed_at || !signedInWithin(token, ADMIN_MFA_PENDING_MS)) throw expired;
  const account = await findSupabaseAccount(data.user.id, "admin");
  if (!account || account.role !== "admin") throw expired;
  assertSessionUsable({ ...account, tokenIssuedAt: authMethodTimestamp(token) });
  return { account, user: data.user, client: createAnonClient(token) };
}

export async function prepareAdminMfa(token: string) {
  const { user, client } = await pendingAdmin(token);
  const factors = user.factors ?? [];
  const verified = factors.filter(factor => factor.factor_type === "totp" && factor.status === "verified");
  if (verified.length) {
    return {
      required: true as const, mode: "challenge" as const,
      factors: verified.map((factor, index) => ({ id: factor.id, label: factor.friendly_name || `Authenticator ${index + 1}` })),
    };
  }
  if (factors.some(factor => factor.status === "verified")) {
    throw new AppError("Contact your administrator to set up an authenticator app", 403);
  }
  for (const factor of factors.filter(factor => factor.factor_type === "totp" && factor.status === "unverified")) {
    const { error } = await client.auth.mfa.unenroll({ factorId: factor.id });
    if (error) throw new AppError("Could not restart authenticator setup. Please try again.", 503);
  }
  const { data, error } = await client.auth.mfa.enroll({ factorType: "totp", issuer: "OrderSlice Admin" });
  if (error || !data) throw new AppError("Could not set up your authenticator. Please try again.", 503);
  return { required: true as const, mode: "enroll" as const, factorId: data.id, qrCode: data.totp.qr_code, secret: data.totp.secret };
}

export async function verifyAdminMfa(token: string | undefined, code: string, factorId?: string, context?: AuditContext) {
  const { account, user, client } = await pendingAdmin(token);
  const factors = (user.factors ?? []).filter(factor => factor.factor_type === "totp");
  const verified = factors.filter(factor => factor.status === "verified");
  const eligible = user.factors?.some(factor => factor.status === "verified") ? verified : factors;
  const factor = factorId ? eligible.find(candidate => candidate.id === factorId) : verified[0];
  if (!factor) throw new AppError("Start authenticator setup again", 422, "ADMIN_MFA_FACTOR_REQUIRED");

  const data = await verifyCode(client, factor.id, code, { ...context, userId: account.id });
  if (data.user.id !== user.id) throw new AppError("Session could not be verified", 401);
  const sessionId = verifiedAdminSessionId(data.access_token);
  await openAdminSession(sessionId, account.id);
  const principal = await resolveAccessPrincipal(data.access_token, "admin");
  auditLog("admin.mfa.success", { userId: account.id, ...context, metadata: { enrolled: factor.status === "unverified" } });
  return { user: principal, accessToken: data.access_token, refreshToken: data.refresh_token };
}

async function verifyCode(client: ReturnType<typeof createAnonClient>, factorId: string, code: string, context: AuditContext) {
  const { data, error } = await client.auth.mfa.challengeAndVerify({ factorId, code });
  if (error || !data) {
    auditLog("admin.mfa.failure", context);
    if (error?.status === 429) throw new AppError("Too many verification attempts. Please try again later.", 429);
    if (error?.status && error.status >= 500) throw new AppError("Authenticator verification is temporarily unavailable", 503);
    throw new AppError("The authenticator code is invalid or expired", 422, "ADMIN_MFA_CODE_INVALID");
  }
  return data;
}

export async function verifyRecentAdminMfa(token: string, code: string, context: AuditContext) {
  const principal = await resolveAccessPrincipal(token, "admin");
  const sessionId = verifiedAdminSessionId(token);
  const client = createAnonClient(token);
  const { data: factors, error } = await client.auth.mfa.listFactors();
  if (error) throw new AppError("Could not load your authenticator. Please try again.", 503);
  const factor = factors.totp[0];
  if (!factor) throw new AppError("Your authenticator is no longer linked. Sign in again.", 403);
  const data = await verifyCode(client, factor.id, code, { ...context, userId: principal.id });
  if (sessionId !== verifiedAdminSessionId(data.access_token)) {
    throw new AppError("Sign in again to verify this action", 401, "ADMIN_SESSION_EXPIRED");
  }
  await renewAdminMfa(sessionId, principal.id);
  auditLog("admin.mfa.success", { ...context, userId: principal.id, metadata: { stepUp: true } });
  return { accessToken: data.access_token, refreshToken: data.refresh_token };
}
