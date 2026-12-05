
// src/admin/profile/profile.repository.ts
//
// Data-access layer for admin profile management.

import type { Prisma } from "../../../generated/prisma/client.js";
import { prisma } from "../../config/prisma.js";
import { lockMediaTarget, scheduleRelease } from "../../features/Upload/media.attach.js";
import { markProfileMediaAttached } from "../../features/Upload/media.repository.js";

async function lockAvatar(tx: Prisma.TransactionClient, userId: string) {
  await lockMediaTarget(tx, "admin-avatar:" + userId);
  const [avatar] = await tx.$queryRaw<{ avatarUrl: string | null; avatarAssetId: string | null }[]>`
    SELECT "avatarUrl", "avatarAssetId" FROM "Profile" WHERE "userId" = ${userId} FOR UPDATE
  `;
  return avatar;
}

export const AdminProfileRepository = {
  async findUserWithProfile(userId: string) {
    return prisma.user.findUnique({
      where:   { id: userId },
      include: { profile: true },
    });
  },

  async findUserById(userId: string) {
    return prisma.user.findUnique({
      where:  { id: userId },
      select: { id: true },
    });
  },

  async updateProfile(userId: string, email: string, profile: {
    fullName: string;
    phone: string | null;
    avatarUrl?: string | null;
    bannerUrl?: string | null;
  }) {
    const result = await prisma.$transaction(async tx => {
      const previous = profile.avatarUrl !== undefined ? await lockAvatar(tx, userId) : undefined;
      const changed = !!previous && profile.avatarUrl !== previous.avatarUrl;
      const fields = changed ? { ...profile, avatarAssetId: null } : profile;
      const user = await tx.user.update({
        where: { id: userId },
        data: { email, profile: { upsert: { update: fields, create: fields } } },
      });
      return { user, released: changed ? previous.avatarAssetId : null };
    });
    await scheduleRelease(result.released);
    return result.user;
  },

  async upsertProfileImage(userId: string, field: "avatarUrl" | "bannerUrl", url: string, assetId: string) {
    const result = await prisma.$transaction(async tx => {
      const previous = field === "avatarUrl" ? await lockAvatar(tx, userId) : undefined;
      const media = field === "avatarUrl"
        ? { avatarUrl: url, avatarAssetId: assetId }
        : { bannerUrl: url };
      const profile = await tx.profile.upsert({
        where: { userId },
        update: media,
        create: { userId, ...media },
      });
      await markProfileMediaAttached(tx, assetId);
      return { profile, released: previous?.avatarAssetId };
    });
    await scheduleRelease(result.released);
    return result.profile;
  },
};
