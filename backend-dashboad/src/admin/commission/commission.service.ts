import { getPlatformAdminState, updatePlatformAdminState } from "../shared/admin.store.js";
import type { UpdateCommissionDTO } from "./commission.schema.js";

class AdminCommissionService {
  async getCommission() {
    const state = await getPlatformAdminState();
    return { amount: state.commissionAmount };
  }

  async updateCommission(data: UpdateCommissionDTO) {
    const state = await updatePlatformAdminState({ commissionAmount: data.amount });
    return { amount: state.commissionAmount };
  }
}

export default new AdminCommissionService();