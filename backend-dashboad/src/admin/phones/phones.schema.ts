import { z } from "zod";

export const listBlockedPhonesQuerySchema = z.object({
  search: z.string().trim().max(40).optional(),
  page:   z.coerce.number().int().min(1).default(1),
  limit:  z.coerce.number().int().min(1).max(100).default(50),
});

export const createBlockedPhoneSchema = z.object({
  phone:  z.string().trim().min(1, "Phone number is required").max(30),
  reason: z.string().trim().max(300).optional(),
});

export const blockedPhoneParamsSchema = z.object({
  id: z.string().uuid("Invalid blocked phone id"),
});

export type ListBlockedPhonesQueryDTO = z.infer<typeof listBlockedPhonesQuerySchema>;
export type CreateBlockedPhoneDTO = z.infer<typeof createBlockedPhoneSchema>;
