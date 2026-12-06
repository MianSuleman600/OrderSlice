import type { Request, Response } from "express";
import addressService from "./addresses.service.js";
import { getCustomerId } from "../helpers.js";
import { createAddressSchema, updateAddressSchema, addressParamsSchema } from "./addresses.schema.js";

export async function listAddresses(req: Request, res: Response) {
  const addresses = await addressService.list(getCustomerId(req));
  res.json({ success: true, data: { addresses } });
}

export async function createAddress(req: Request, res: Response) {
  const address = await addressService.create(getCustomerId(req), createAddressSchema.parse(req.body));

  res.status(201).json({ success: true, data: { address } });
}

export async function updateAddress(req: Request, res: Response) {
  const { addressId } = addressParamsSchema.parse(req.params);
  const address = await addressService.update(getCustomerId(req), addressId, updateAddressSchema.parse(req.body));
  res.json({ success: true, data: { address } });
}

export async function deleteAddress(req: Request, res: Response) {
  const { addressId } = addressParamsSchema.parse(req.params);
  await addressService.remove(getCustomerId(req), addressId);
  res.json({ success: true, message: "Address deleted" });
}
