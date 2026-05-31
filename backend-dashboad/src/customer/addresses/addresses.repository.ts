// src/customer/addresses/addresses.repository.ts
//
// Data-access layer for customer addresses.

import { prisma } from "../../config/prisma.js";

export const CustomerAddressRepository = {
  async findMany(customerId: string) {
    return prisma.customerAddress.findMany({
      where:   { customerId },
      orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
    });
  },

  async clearDefaults(customerId: string) {
    return prisma.customerAddress.updateMany({
      where: { customerId, isDefault: true },
      data:  { isDefault: false },
    });
  },

  async create(data: {
    customerId: string;
    label: string;
    addressLine1: string;
    addressLine2?: string | null;
    city: string;
    latitude?: number | null;
    longitude?: number | null;
    isDefault?: boolean;
  }) {
    return prisma.customerAddress.create({
      data: {
        customerId:   data.customerId,
        label:        data.label,
        addressLine1: data.addressLine1,
        addressLine2: data.addressLine2 ?? null,
        city:         data.city,
        latitude:     data.latitude ?? null,
        longitude:    data.longitude ?? null,
        isDefault:    data.isDefault ?? false,
      },
    });
  },

  async findById(customerId: string, addressId: string) {
    return prisma.customerAddress.findFirst({
      where: { id: addressId, customerId },
    });
  },

  async update(addressId: string, data: Record<string, unknown>) {
    return prisma.customerAddress.update({
      where: { id: addressId },
      data,
    });
  },

  async deleteByCustomer(customerId: string, addressId: string) {
    return prisma.customerAddress.deleteMany({
      where: { id: addressId, customerId },
    });
  },
};
