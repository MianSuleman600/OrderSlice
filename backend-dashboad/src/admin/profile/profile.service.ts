// src/admin/profile/profile.service.ts
//
// Business logic layer — delegates DB access to the repository.

import { AdminProfileRepository } from "./profile.repository.js";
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
    };
  }

  async updateProfile(userId: string, data: UpdateAdminProfileDTO) {
    const user = await AdminProfileRepository.findUserById(userId);
    if (!user) throw new AppError("Admin profile not found", 404);

    await AdminProfileRepository.updateUserEmail(userId, data.email);
    await AdminProfileRepository.upsertProfile(userId, {
      fullName: data.fullName,
      phone: data.phone || null,
      avatarUrl: data.avatarUrl || null,
    });

    return this.getProfile(userId);
  }
}

export default new AdminProfileService();
