import { z } from "zod";
import { prisma } from "../../config/prisma.js";
import { AppError } from "../../utils/AppError.js";
import { decodeJwtPayload } from "./auth.session.js";

export const ADMIN_SESSION_MAX_MS = 8 * 60 * 60_000;
export const ADMIN_SESSION_IDLE_MS = 30 * 60_000;
export const ADMIN_MFA_PENDING_MS = 5 * 60_000;
const ADMIN_RECENT_MFA_MS = 10 * 60_000;

/** Claims are read only after Supabase has authenticated the token. */
export function verifiedAdminSessionId(token: string): string {
  const claims = decodeJwtPayload(token);
  const sessionId = z.uuid().safeParse(claims?.session_id);
  if (claims?.aal !== "aal2" || !sessionId.success) {
    throw new AppError("Verify your authenticator to sign in", 401, "ADMIN_MFA_REQUIRED");
  }
  return sessionId.data;
}

export async function openAdminSession(id: string, userId: string, now = new Date()) {
  // A duplicate verification response must not extend a session.
  return prisma.adminSession.upsert({
    where: { id }, update: {},
    create: { id, userId, expiresAt: new Date(now.getTime() + ADMIN_SESSION_MAX_MS), lastActiveAt: now, verifiedAt: now },
  });
}

export async function checkAdminSession(id: string, userId: string, touch = false, now = new Date()) {
  const where = activeAdminSession(id, userId, now);
  const valid = touch
    ? (await prisma.adminSession.updateMany({ where, data: { lastActiveAt: now } })).count > 0
    : Boolean(await prisma.adminSession.findFirst({ where, select: { id: true } }));
  if (!valid) throw new AppError("Your admin session expired. Sign in again.", 401, "ADMIN_SESSION_EXPIRED");
}

function activeAdminSession(id: string, userId: string, now: Date) {
  return {
    id, userId, expiresAt: { gt: now },
    lastActiveAt: { gt: new Date(now.getTime() - ADMIN_SESSION_IDLE_MS) },
    user: { role: "admin" as const, adminAccess: { not: null } },
  };
}

export async function requireRecentAdminMfa(id: string, userId: string, now = new Date()) {
  const session = await prisma.adminSession.findFirst({
    where: { ...activeAdminSession(id, userId, now), verifiedAt: { gt: new Date(now.getTime() - ADMIN_RECENT_MFA_MS) } },
    select: { id: true },
  });
  if (!session) throw new AppError("Verify your authenticator again before retrying this action.", 403, "ADMIN_MFA_RECENT_REQUIRED");
}

export async function renewAdminMfa(id: string, userId: string, now = new Date()) {
  const result = await prisma.adminSession.updateMany({
    where: activeAdminSession(id, userId, now), data: { verifiedAt: now, lastActiveAt: now },
  });
  if (!result.count) throw new AppError("Your admin session expired. Sign in again.", 401, "ADMIN_SESSION_EXPIRED");
}

export async function removeAdminSession(id: string, userId: string, scope: "local" | "global") {
  await prisma.adminSession.deleteMany({ where: scope === "global" ? { userId } : { id, userId } });
}
