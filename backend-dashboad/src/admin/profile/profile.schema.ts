import { z } from "zod";

export const updateAdminProfileSchema = z.object({
  fullName: z.string().trim().min(1, "Full name is required"),
  email: z.string().trim().email("Valid email is required"),
  phone: z.string().trim().min(3).optional().or(z.literal("")),
  avatarUrl: z.string().trim().url("Avatar URL must be valid").optional().or(z.literal("")),
  bannerUrl: z.string().trim().url("Banner URL must be valid").optional().or(z.literal("")),
});

export type UpdateAdminProfileDTO = z.infer<typeof updateAdminProfileSchema>;
