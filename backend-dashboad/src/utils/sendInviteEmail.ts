import { env } from "../config/env.js";
import { createMailTransport } from "./mailTransport.js";

interface SendInviteEmailInput {
  to: string;
  ownerName: string;
  shopName: string;
  inviteUrl: string;
  expiresAt: Date;
}

export async function sendInviteEmail(input: SendInviteEmailInput): Promise<boolean> {
  const transporter = createMailTransport();
  if (!transporter) {
    console.warn("SMTP is not configured; invite email was skipped.");
    return false;
  }

  await transporter.sendMail({
    from: env.smtp.from,
    to: input.to,
    subject: `Invitation to join ${input.shopName}`,
    text: [
      `Hello ${input.ownerName},`,
      "",
      `You have been invited to join ${input.shopName}.`,
      `Complete your registration here: ${input.inviteUrl}`,
      `This link expires on ${input.expiresAt.toISOString()}.`,
    ].join("\n"),
  });
  return true;
}
