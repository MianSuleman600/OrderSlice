// src/customer/addresses/addresses.service.ts
//
// Business logic layer — delegates DB access to the repository.

import { CustomerAddressRepository } from "./addresses.repository.js";
import { AppError } from "../../utils/AppError.js";
import type { z } from "zod";
import type { createAddressSchema, updateAddressSchema } from "./addresses.schema.js";
import { deliveryRecipient } from "./deliveryAddress.js";
import { zoneDescendants } from "../zones/deliveryZones.js";
import { listActiveZones } from "../zones/zones.service.js";

async function validateZone(zoneId: string | null | undefined) {
  if (zoneId && zoneDescendants(await listActiveZones(), zoneId).length === 0) {
    throw new AppError("Select an active delivery area", 422, "INVALID_DELIVERY_ZONE");
  }
}

function validatePin(latitude: number | null | undefined, longitude: number | null | undefined) {
  if ((latitude == null) !== (longitude == null)) {
    throw new AppError("Set both coordinates or remove the delivery pin", 422, "INVALID_DELIVERY_PIN");
  }
}

class CustomerAddressService {
  async list(customerId: string) {
    return CustomerAddressRepository.findMany(customerId);
  }

  async create(
    customerId: string,
    data: z.infer<typeof createAddressSchema>,
  ) {
    const recipient = deliveryRecipient(data);
    validatePin(data.latitude, data.longitude);
    await validateZone(data.zoneId);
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
      zoneId: data.zoneId ?? null,
      landmark: data.landmark || null,
      ...recipient,
    });
  }

  async update(
    customerId: string,
    addressId: string,
    data: z.infer<typeof updateAddressSchema>,
  ) {
    const address = await CustomerAddressRepository.findById(customerId, addressId);
    if (!address) throw new AppError("Address not found", 404);
    const updatesRecipient = data.isForSomeoneElse !== undefined || data.recipientName !== undefined || data.recipientPhone !== undefined;
    const recipient = updatesRecipient ? deliveryRecipient({ ...address, ...data }) : {};
    if (data.latitude !== undefined || data.longitude !== undefined) {
      validatePin(data.latitude !== undefined ? data.latitude : address.latitude,
        data.longitude !== undefined ? data.longitude : address.longitude);
    }
    await validateZone(data.zoneId);

    if (data.isDefault) {
      await CustomerAddressRepository.clearDefaults(customerId);
    }

    return CustomerAddressRepository.update(customerId, addressId, {
      ...(data.label !== undefined && { label: data.label }),
      ...(data.addressLine1 !== undefined && { addressLine1: data.addressLine1 }),
      ...(data.addressLine2 !== undefined && { addressLine2: data.addressLine2 }),
      ...(data.city !== undefined && { city: data.city }),
      ...(data.latitude !== undefined && { latitude: data.latitude }),
      ...(data.longitude !== undefined && { longitude: data.longitude }),
      ...(data.isDefault !== undefined && { isDefault: data.isDefault }),
      ...(data.zoneId !== undefined && { zoneId: data.zoneId }),
      ...(data.landmark !== undefined && { landmark: data.landmark || null }),
      ...recipient,
    });
  }

  async remove(customerId: string, addressId: string) {
    const result = await CustomerAddressRepository.deleteByCustomer(customerId, addressId);
    if (result.count === 0) throw new AppError("Address not found", 404);
    return true;
  }
}

export default new CustomerAddressService();
