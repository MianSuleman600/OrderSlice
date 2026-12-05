import { z } from "zod";

export const updateAdminProfileSchema = z.object({
  fullName: z.string().trim().min(1, "Full name is required"),
  email: z.string().trim().email("Valid email is required"),
  phone: z.string().trim().min(3).optional().or(z.literal("")),
  avatarUrl: z.string().trim().url({ protocol: /^https?$/, error: "Avatar URL must be an HTTP or HTTPS URL" }).optional().or(z.literal("")),
  bannerUrl: z.string().trim().url({ protocol: /^https?$/, error: "Banner URL must be an HTTP or HTTPS URL" }).optional().or(z.literal("")),
});

export type UpdateAdminProfileDTO = z.infer<typeof updateAdminProfileSchema>;
