import { ModifierGroupsRepository } from "./modifier-groups.repository.js";
import { AppError } from "../../utils/AppError.js";
import { invalidateCache } from "../../middleware/responseCache.js";
import type {
  CreateModifierGroupDTO,
  UpdateModifierGroupDTO,
  CreateModifierOptionDTO,
  UpdateModifierOptionDTO,
} from "./modifier-groups.schema.js";
import { prisma } from "../../config/prisma.js";

class ModifierGroupsService {
  private async assertItemBelongsToShop(shopId: string, menuItemId: string) {
    const item = await prisma.menuItem.findFirst({
      where:  { id: menuItemId, shopId, deletedAt: null },
      select: { id: true },
    });
    if (!item) throw new AppError("Menu item not found", 404);
  }

  async listGroups(shopId: string, menuItemId: string) {
    await this.assertItemBelongsToShop(shopId, menuItemId);
    return ModifierGroupsRepository.findAllForItem(shopId, menuItemId);
  }

  async createGroup(shopId: string, menuItemId: string, data: CreateModifierGroupDTO) {
    await this.assertItemBelongsToShop(shopId, menuItemId);
    const group = await ModifierGroupsRepository.create(shopId, menuItemId, data);
    void invalidateCache(`http-cache:/api/v1/customer/shops/${shopId}*`);
    return group;
  }

  async updateGroup(shopId: string, menuItemId: string, groupId: string, data: UpdateModifierGroupDTO) {
    await this.assertItemBelongsToShop(shopId, menuItemId);
    const existing = await ModifierGroupsRepository.findById(shopId, groupId);
    if (!existing) throw new AppError("Modifier group not found", 404);

    if (data.minSelect !== undefined && data.maxSelect !== undefined && data.minSelect > data.maxSelect) {
      throw new AppError("minSelect cannot exceed maxSelect", 400);
    }

    const updated = await ModifierGroupsRepository.update(shopId, groupId, data);
    void invalidateCache(`http-cache:/api/v1/customer/shops/${shopId}*`);
    return updated;
  }

  async deleteGroup(shopId: string, menuItemId: string, groupId: string) {
    await this.assertItemBelongsToShop(shopId, menuItemId);
    const existing = await ModifierGroupsRepository.findById(shopId, groupId);
    if (!existing) throw new AppError("Modifier group not found", 404);
    await ModifierGroupsRepository.delete(shopId, groupId);
    void invalidateCache(`http-cache:/api/v1/customer/shops/${shopId}*`);
  }

  async addOption(shopId: string, menuItemId: string, groupId: string, data: CreateModifierOptionDTO) {
    await this.assertItemBelongsToShop(shopId, menuItemId);
    const group = await ModifierGroupsRepository.findById(shopId, groupId);
    if (!group) throw new AppError("Modifier group not found", 404);
    const option = await ModifierGroupsRepository.addOption(shopId, groupId, data);
    void invalidateCache(`http-cache:/api/v1/customer/shops/${shopId}*`);
    return option;
  }

  async updateOption(
    shopId: string, menuItemId: string, groupId: string,
    optionId: string, data: UpdateModifierOptionDTO,
  ) {
    await this.assertItemBelongsToShop(shopId, menuItemId);
    const existing = await ModifierGroupsRepository.findOptionById(shopId, groupId, optionId);
    if (!existing) throw new AppError("Modifier option not found", 404);
    const updated = await ModifierGroupsRepository.updateOption(shopId, optionId, data);
    void invalidateCache(`http-cache:/api/v1/customer/shops/${shopId}*`);
    return updated;
  }

  async deleteOption(shopId: string, menuItemId: string, groupId: string, optionId: string) {
    await this.assertItemBelongsToShop(shopId, menuItemId);
    const existing = await ModifierGroupsRepository.findOptionById(shopId, groupId, optionId);
    if (!existing) throw new AppError("Modifier option not found", 404);

    const group = await ModifierGroupsRepository.findById(shopId, groupId);
    if (group && group.options.length <= 1) {
      throw new AppError("Cannot delete the last option in a group — delete the group instead", 400);
    }

    await ModifierGroupsRepository.deleteOption(shopId, optionId);
    void invalidateCache(`http-cache:/api/v1/customer/shops/${shopId}*`);
  }
}

export default new ModifierGroupsService();
