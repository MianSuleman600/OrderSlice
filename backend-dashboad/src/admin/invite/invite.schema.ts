import { z } from "zod";

export const createInviteSchema = z.object({
  expiresInDays: z.literal(1).default(1),
});

export const inviteParamsSchema = z.object({
  inviteId: z.string().uuid("Invalid invite ID"),
});

export const verifyTokenSchema = z.object({
  token: z.string().min(1, "Token is required"),
});

export type CreateInviteDTO = z.infer<typeof createInviteSchema>;
