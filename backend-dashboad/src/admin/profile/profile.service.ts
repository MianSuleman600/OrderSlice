// src/admin/profile/profile.service.ts
//
// Business logic layer — delegates DB access to the repository.

import { AdminProfileRepository } from "./profile.repository.js";
import { uploadAdminProfileImage } from "../../features/Upload/upload.service.js";
import { AppError } from "../../utils/AppError.js";
import type { UpdateAdminProfileDTO } from "./profile.schema.js";

class AdminProfileService {
  async getProfile(userId: string) {
    const user = await AdminProfileRepository.findUserWithProfile(userId);
    if (!user) throw new AppError("Admin profile not found", 404);

    return {
      fullName: user.profile?.fullName ?? "",
      email: user.email,
      phone: user.profile?.phone ?? "",
      avatarUrl: user.profile?.avatarUrl ?? "",
      bannerUrl: user.profile?.bannerUrl ?? "",
    };
  }

  async updateProfile(userId: string, data: UpdateAdminProfileDTO) {
    const user = await AdminProfileRepository.findUserById(userId);
    if (!user) throw new AppError("Admin profile not found", 404);

    await AdminProfileRepository.updateProfile(userId, data.email, {
      fullName: data.fullName,
      phone: data.phone || null,
      avatarUrl: data.avatarUrl === "" ? null : data.avatarUrl,
      bannerUrl: data.bannerUrl === "" ? null : data.bannerUrl,
    });

    return this.getProfile(userId);
  }

  async uploadProfileImage(userId: string, kind: "avatar" | "cover", buffer: Buffer) {
    const user = await AdminProfileRepository.findUserById(userId);
    if (!user) throw new AppError("Admin profile not found", 404);

    const uploaded = await uploadAdminProfileImage(userId, kind, buffer);
    const field = kind === "avatar" ? "avatarUrl" : "bannerUrl";
    await AdminProfileRepository.upsertProfileImage(userId, field, uploaded.url, uploaded.assetId);
    return uploaded;
  }
}

export default new AdminProfileService();
