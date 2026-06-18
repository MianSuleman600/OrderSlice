import { z } from "zod";

export const updateAdminSettingsSchema = z.object({
  emailNotifications: z.boolean().optional(),
  autoApproveShops: z.boolean().optional(),
  commissionRate: z.number().min(0).max(1).optional(),
});

export type UpdateAdminSettingsDTO = z.infer<typeof updateAdminSettingsSchema>;
