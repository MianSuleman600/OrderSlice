import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../config/prisma.js";
import { auditLog, requestContext } from "../../core/auth/auth.audit.js";
import { disconnectAdminSockets } from "../../core/realtime/socketServer.js";
import { AppError } from "../../utils/AppError.js";
import { asyncHandler } from "../../utils/asyncHandler.js";

const router = Router();
const roleSchema = z.object({ access: z.enum(["platform", "operations", "finance", "support"]).nullable() });

router.get("/team", asyncHandler(async (_req, res) => {
  const users = await prisma.user.findMany({
    where: { role: "admin", profile: { isNot: null } },
    select: { id: true, email: true, adminAccess: true, profile: { select: { fullName: true } } },
    orderBy: { email: "asc" },
  });
  res.json({ success: true, data: users.map(user => ({
    id: user.id, email: user.email, fullName: user.profile?.fullName, access: user.adminAccess,
  })) });
}));

router.patch("/team/:userId", asyncHandler(async (req, res) => {
  const userId = z.string().uuid().parse(req.params.userId);
  const { access } = roleSchema.parse(req.body);
  const actorId = req.user!.id;
  if (actorId === userId) throw new AppError("Ask another platform admin to change your access", 409);

  const previous = await prisma.$transaction(async tx => {
    // Recheck the actor after serializing role changes so two admins cannot demote each other.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('orderslice:platform-admin-team'))`;
    const actor = await tx.user.findUnique({ where: { id: actorId, role: "admin" }, select: { adminAccess: true } });
    if (actor?.adminAccess !== "platform") throw new AppError("Platform admin access required", 403);

    const target = await tx.user.findUnique({ where: { id: userId, role: "admin" }, select: { adminAccess: true } });
    if (!target) throw new AppError("Admin account not found", 404);
    if (target.adminAccess === access) return access;
    await tx.user.update({ where: { id: userId, role: "admin" }, data: { adminAccess: access } });
    await tx.adminSession.deleteMany({ where: { userId } });
    return target.adminAccess;
  });

  disconnectAdminSockets(userId);
  auditLog("admin.team.access_changed", {
    userId: actorId,
    ...requestContext(req),
    metadata: { targetUserId: userId, previous, access },
  });
  res.json({ success: true, data: { id: userId, access } });
}));

export default router;
