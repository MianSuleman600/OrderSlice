import type { Request, Response } from "express";
import addressService from "./addresses.service.js";
import { getCustomerId } from "../helpers.js";
import { createAddressSchema, updateAddressSchema, addressParamsSchema } from "./addresses.schema.js";

export async function listAddresses(req: Request, res: Response) {
  const addresses = await addressService.list(getCustomerId(req));
  res.json({ success: true, data: { addresses } });
}

export async function createAddress(req: Request, res: Response) {
  const { label, addressLine1, addressLine2, city, latitude, longitude, isDefault } =
    createAddressSchema.parse(req.body);

  const address = await addressService.create(getCustomerId(req), {
    label,
    addressLine1,
    city,
    ...(addressLine2 != null && { addressLine2 }),
    ...(latitude     != null && { latitude }),
    ...(longitude    != null && { longitude }),
    ...(isDefault    != null && { isDefault }),
  });

  res.status(201).json({ success: true, data: { address } });
}

export async function updateAddress(req: Request, res: Response) {
  const { addressId } = addressParamsSchema.parse(req.params);
  const { label, addressLine1, addressLine2, city, latitude, longitude, isDefault } =
    updateAddressSchema.parse(req.body);

  const data: Record<string, unknown> = {};
  if (label        != null) data.label = label;
  if (addressLine1 != null) data.addressLine1 = addressLine1;
  if (addressLine2 != null) data.addressLine2 = addressLine2;
  if (city         != null) data.city = city;
  if (latitude     != null) data.latitude = latitude;
  if (longitude    != null) data.longitude = longitude;
  if (isDefault    != null) data.isDefault = isDefault;

  const address = await addressService.update(getCustomerId(req), addressId, data);
  res.json({ success: true, data: { address } });
}

export async function deleteAddress(req: Request, res: Response) {
  const { addressId } = addressParamsSchema.parse(req.params);
  await addressService.remove(getCustomerId(req), addressId);
  res.json({ success: true, message: "Address deleted" });
}
