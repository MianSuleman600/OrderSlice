import { prisma } from "../../config/prisma.js";
import { Decimal } from "@prisma/client/runtime/client";

const optionSelect = {
  id:              true,
  name:            true,
  priceAdjustment: true,
  isDefault:       true,
  isAvailable:     true,
  sortOrder:       true,
  ingredientId:    true,
  ingredient: {
    select: {
      id:       true,
      slug:     true,
      nameEn:   true,
      nameUr:   true,
      imageUrl: true,
      isVeg:    true,
    },
  },
} as const;

const groupSelect = {
  id:          true,
  name:        true,
  description: true,
  isRequired:  true,
  minSelect:   true,
  maxSelect:   true,
  sortOrder:   true,
  isActive:    true,
  options:     { select: optionSelect, orderBy: { sortOrder: "asc" as const } },
} as const;

export const ModifierGroupsRepository = {
  async findAllForItem(shopId: string, menuItemId: string) {
    return prisma.modifierGroup.findMany({
      where:   { shopId, menuItemId },
      select:  groupSelect,
      orderBy: { sortOrder: "asc" },
    });
  },

  async findById(shopId: string, groupId: string) {
    return prisma.modifierGroup.findFirst({
      where:  { id: groupId, shopId },
      select: groupSelect,
    });
  },

  async create(
    shopId: string,
    menuItemId: string,
    data: {
      name: string; description?: string; isRequired: boolean;
      minSelect: number; maxSelect: number; sortOrder: number; isActive: boolean;
      options: Array<{ name: string; priceAdjustment: number; isDefault: boolean; isAvailable: boolean; sortOrder: number; ingredientId?: string | null }>;
    },
  ) {
    return prisma.modifierGroup.create({
      data: {
        shopId,
        menuItemId,
        name:        data.name,
        description: data.description ?? null,
        isRequired:  data.isRequired,
        minSelect:   data.minSelect,
        maxSelect:   data.maxSelect,
        sortOrder:   data.sortOrder,
        isActive:    data.isActive,
        options: {
          create: data.options.map((o) => ({
            shopId,
            name:            o.name,
            priceAdjustment: new Decimal(o.priceAdjustment),
            isDefault:       o.isDefault,
            isAvailable:     o.isAvailable,
            sortOrder:       o.sortOrder,
            ingredientId:    o.ingredientId ?? null,
          })),
        },
      },
      select: groupSelect,
    });
  },

  async update(shopId: string, groupId: string, data: Partial<{
    name: string; description: string; isRequired: boolean;
    minSelect: number; maxSelect: number; sortOrder: number; isActive: boolean;
  }>) {
    return prisma.modifierGroup.update({
      where:  { id: groupId, shopId },
      data:   { ...data, updatedAt: new Date() },
      select: groupSelect,
    });
  },

  async delete(shopId: string, groupId: string) {
    return prisma.modifierGroup.delete({ where: { id: groupId, shopId } });
  },

  async addOption(shopId: string, groupId: string, data: {
    name: string; priceAdjustment: number; isDefault: boolean; isAvailable: boolean; sortOrder: number; ingredientId?: string | null;
  }) {
    return prisma.modifier.create({
      data: {
        shopId,
        groupId,
        name:            data.name,
        priceAdjustment: new Decimal(data.priceAdjustment),
        isDefault:       data.isDefault,
        isAvailable:     data.isAvailable,
        sortOrder:       data.sortOrder,
        ingredientId:    data.ingredientId ?? null,
      },
      select: optionSelect,
    });
  },

  async updateOption(shopId: string, optionId: string, data: Partial<{
    name: string; priceAdjustment: number; isDefault: boolean; isAvailable: boolean; sortOrder: number; ingredientId: string | null;
  }>) {
    return prisma.modifier.update({
      where:  { id: optionId, shopId },
      data: {
        ...data,
        ...(data.priceAdjustment !== undefined && { priceAdjustment: new Decimal(data.priceAdjustment) }),
        updatedAt: new Date(),
      },
      select: optionSelect,
    });
  },

  async deleteOption(shopId: string, optionId: string) {
    return prisma.modifier.delete({ where: { id: optionId, shopId } });
  },

  async findOptionById(shopId: string, groupId: string, optionId: string) {
    return prisma.modifier.findFirst({
      where:  { id: optionId, groupId, shopId },
      select: { id: true, groupId: true },
    });
  },
};
