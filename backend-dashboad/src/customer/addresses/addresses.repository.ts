// src/customer/addresses/addresses.repository.ts
//
// Data-access layer for customer addresses.

import { prisma } from "../../config/prisma.js";
import type { Prisma } from "../../../generated/prisma/client.js";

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

  async create(data: Prisma.CustomerAddressUncheckedCreateInput) {
    return prisma.customerAddress.create({
      data,
    });
  },

  async findById(customerId: string, addressId: string) {
    return prisma.customerAddress.findFirst({
      where: { id: addressId, customerId },
    });
  },

  async update(customerId: string, addressId: string, data: Prisma.CustomerAddressUncheckedUpdateInput) {
    return prisma.customerAddress.update({
      where: { id: addressId, customerId },
      data,
    });
  },

  async deleteByCustomer(customerId: string, addressId: string) {
    return prisma.customerAddress.deleteMany({
      where: { id: addressId, customerId },
    });
  },
};
