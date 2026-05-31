// src/admin/profile/profile.repository.ts
//
// Data-access layer for admin profile management.

import { prisma } from "../../config/prisma.js";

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

  async updateUserEmail(userId: string, email: string) {
    return prisma.user.update({
      where: { id: userId },
      data:  { email },
    });
  },

  async upsertProfile(userId: string, data: {
    fullName: string;
    phone?: string | null;
    avatarUrl?: string | null;
  }) {
    return prisma.profile.upsert({
      where:  { userId },
      update: {
        fullName:  data.fullName,
        phone:     data.phone || null,
        avatarUrl: data.avatarUrl || null,
      },
      create: {
        userId,
        fullName:  data.fullName,
        phone:     data.phone || null,
        avatarUrl: data.avatarUrl || null,
      },
    });
  },
};
