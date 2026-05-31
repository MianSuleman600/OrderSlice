import { getPlatformAdminState, updatePlatformAdminState } from "../shared/admin.store.js";
import type { UpdateAdminSettingsDTO } from "./settings.schema.js";

class AdminSettingsService {
  async getSettings() {
    const state = await getPlatformAdminState();
    return {
      emailNotifications: state.emailNotifications,
      autoApproveShops: state.autoApproveShops,
    };
  }

  async updateSettings(data: UpdateAdminSettingsDTO) {
    const state = await updatePlatformAdminState({
      emailNotifications: data.emailNotifications,
      autoApproveShops: data.autoApproveShops,
    });

    return {
      emailNotifications: state.emailNotifications,
      autoApproveShops: state.autoApproveShops,
    };
  }
}

export default new AdminSettingsService();