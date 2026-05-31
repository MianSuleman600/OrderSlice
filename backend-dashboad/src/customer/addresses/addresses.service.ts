// src/customer/addresses/addresses.service.ts
//
// Business logic layer — delegates DB access to the repository.

import { CustomerAddressRepository } from "./addresses.repository.js";
import { AppError } from "../../utils/AppError.js";

class CustomerAddressService {
  async list(customerId: string) {
    return CustomerAddressRepository.findMany(customerId);
  }

  async create(
    customerId: string,
    data: {
      label: string;
      addressLine1: string;
      addressLine2?: string;
      city: string;
      latitude?: number;
      longitude?: number;
      isDefault?: boolean;
    }
  ) {
    // If setting as default, unset existing default
    if (data.isDefault) {
      await CustomerAddressRepository.clearDefaults(customerId);
    }

    return CustomerAddressRepository.create({
      customerId,
      label: data.label,
      addressLine1: data.addressLine1,
      addressLine2: data.addressLine2 ?? null,
      city: data.city,
      latitude: data.latitude ?? null,
      longitude: data.longitude ?? null,
      isDefault: data.isDefault ?? false,
    });
  }

  async update(
    customerId: string,
    addressId: string,
    data: Partial<{
      label: string;
      addressLine1: string;
      addressLine2: string;
      city: string;
      latitude: number;
      longitude: number;
      isDefault: boolean;
    }>
  ) {
    const address = await CustomerAddressRepository.findById(customerId, addressId);
    if (!address) throw new AppError("Address not found", 404);

    if (data.isDefault) {
      await CustomerAddressRepository.clearDefaults(customerId);
    }

    return CustomerAddressRepository.update(addressId, data);
  }

  async remove(customerId: string, addressId: string) {
    const result = await CustomerAddressRepository.deleteByCustomer(customerId, addressId);
    if (result.count === 0) throw new AppError("Address not found", 404);
    return true;
  }
}

export default new CustomerAddressService();
