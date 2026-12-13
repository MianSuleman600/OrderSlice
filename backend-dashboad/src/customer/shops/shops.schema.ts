import { z } from "zod";
import { deliveryZoneIdSchema } from "../zones/deliveryZones.js";

const coordinate = z.union([z.string().trim().min(1), z.number()]).transform(Number);

const shopListingFields = z.object({
  search:      z.string().max(200).optional(),
  cuisineType: z.string().max(100).optional(),
  limit:       z.coerce.number().int().min(1).max(50).default(20),
  offset:      z.coerce.number().int().min(0).default(0),
  lat:         coordinate.pipe(z.number().min(-90).max(90)).optional(),
  lng:         coordinate.pipe(z.number().min(-180).max(180)).optional(),
  zoneId:      deliveryZoneIdSchema.optional(),
});

function hasCoordinatePair({ lat, lng }: { lat?: number | undefined; lng?: number | undefined }) {
  return (lat === undefined) === (lng === undefined);
}

const coordinateError = { path: ["lng"], message: "lat and lng must be provided together" };
export const listShopsQuerySchema = shopListingFields.refine(hasCoordinatePair, coordinateError);
export const searchDishesQuerySchema = shopListingFields.pick({
  limit: true, offset: true, lat: true, lng: true, zoneId: true,
}).extend({ search: z.string().trim().min(1).max(200) }).refine(hasCoordinatePair, coordinateError);

export const shopSlugParamsSchema = z.object({
  slug: z.string().min(1, "slug is required"),
});

export const shopIdParamsSchema = z.object({
  shopId: z.string().uuid("shopId must be a valid UUID"),
});
