import type { Prisma } from "../../../generated/prisma/client.js";
import { prisma } from "../../config/prisma.js";

type PlatformAdminState = {
  emailNotifications: boolean;
  autoApproveShops: boolean;
  commissionRate: number;
};

const defaults: PlatformAdminState = {
  emailNotifications: true,
  autoApproveShops: false,
  commissionRate: 0.05,
};

const PLATFORM_SETTINGS_ID = "platform-settings-singleton";

async function findSettings(db: Prisma.TransactionClient) {
  return await db.platformSettings.findUnique({ where: { id: PLATFORM_SETTINGS_ID } })
    ?? await db.platformSettings.findFirst({ orderBy: [{ updatedAt: "desc" }, { id: "asc" }] });
}

function toState(record: Awaited<ReturnType<typeof findSettings>>): PlatformAdminState {
  return record ? {
    emailNotifications: record.emailNotifications,
    autoApproveShops: record.autoApproveShops,
    commissionRate: Number(record.commissionRate),
  } : { ...defaults };
}

export async function getPlatformAdminState(db: Prisma.TransactionClient = prisma): Promise<PlatformAdminState> {
  return toState(await findSettings(db));
}

export function updatePlatformAdminState(patch: Partial<PlatformAdminState>, actorId?: string) {
  return prisma.$transaction(async tx => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('orderslice:platform-settings'))`;
    const current = await findSettings(tx);
    const changes = { ...patch, ...(actorId ? { updatedBy: actorId } : {}) };
    if (current) {
      return toState(await tx.platformSettings.update({
        where: { id: current.id },
        data: { ...changes, id: PLATFORM_SETTINGS_ID },
      }));
    }
    return toState(await tx.platformSettings.create({
      data: { ...defaults, ...changes, id: PLATFORM_SETTINGS_ID },
    }));
  });
}
