import { z } from "zod";

export const updateAdminSettingsSchema = z.object({
  emailNotifications: z.boolean(),
  autoApproveShops: z.boolean(),
});

export type UpdateAdminSettingsDTO = z.infer<typeof updateAdminSettingsSchema>;
