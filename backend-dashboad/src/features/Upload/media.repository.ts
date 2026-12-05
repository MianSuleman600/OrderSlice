import { randomUUID } from "node:crypto";
import type { Prisma } from "../../../generated/prisma/client.js";
import { prisma } from "../../config/prisma.js";
import { env } from "../../config/env.js";
import { AppError } from "../../utils/AppError.js";

type MediaAssetDraft = Omit<Prisma.MediaAssetCreateInput, "id" | "baseKey" | "status" | "attachedAt" | "deletedAt" | "createdAt">;

export function reserveMediaAsset(directory: string, draft: MediaAssetDraft) {
  return prisma.$transaction(async tx => {
    if (draft.ownerType === "SHOP") {
      // Serialize reservations for this shop across API instances without holding a lock during Storage I/O.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`shop-media:${draft.ownerId}`}, 0))`;
      const total = await tx.mediaAsset.aggregate({
        where: { ownerType: "SHOP", ownerId: draft.ownerId, status: { in: ["PENDING", "ATTACHED"] } },
        _sum: { bytes: true },
      });
      if ((total._sum.bytes ?? 0) + draft.bytes > env.media.shopQuotaBytes) {
        throw new AppError("Your shop has reached its media storage limit.", 409, "MEDIA_QUOTA_EXCEEDED");
      }
    }

    // Prisma generates the CUID. The provisional key stays inside this transaction.
    const { id } = await tx.mediaAsset.create({
      data: { ...draft, baseKey: `${directory}/pending-${randomUUID()}`, status: "PENDING" },
      select: { id: true },
    });
    return tx.mediaAsset.update({
      where: { id },
      data: { baseKey: `${directory}/${id}` },
      select: { id: true, baseKey: true },
    });
  }, { isolationLevel: "ReadCommitted" });
}

export function markProfileMediaAttached(tx: Prisma.TransactionClient, id: string) {
  return tx.mediaAsset.update({
    where: { id, status: "PENDING" },
    data: { status: "ATTACHED", attachedAt: new Date() },
    select: { id: true },
  });
}
