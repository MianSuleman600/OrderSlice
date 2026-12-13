import { getPlatformAdminState, updatePlatformAdminState } from "../shared/admin.store.js";
import type { UpdateAdminSettingsDTO } from "./settings.schema.js";

class AdminSettingsService {
  async getSettings() {
    const state = await getPlatformAdminState();
    return {
      emailNotifications: state.emailNotifications,
      autoApproveShops: state.autoApproveShops,
      commissionRate: state.commissionRate,
      commissionRatePercent: Math.round(state.commissionRate * 100 * 100) / 100,
    };
  }

  async updateSettings(data: UpdateAdminSettingsDTO, actorId: string) {
    const state = await updatePlatformAdminState({
      ...(data.emailNotifications !== undefined ? { emailNotifications: data.emailNotifications } : {}),
      ...(data.autoApproveShops !== undefined ? { autoApproveShops: data.autoApproveShops } : {}),
      ...(data.commissionRate !== undefined ? { commissionRate: data.commissionRate } : {}),
    }, actorId);

    return {
      emailNotifications: state.emailNotifications,
      autoApproveShops: state.autoApproveShops,
      commissionRate: state.commissionRate,
      commissionRatePercent: Math.round(state.commissionRate * 100 * 100) / 100,
    };
  }
}

export default new AdminSettingsService();
