import nodemailer from "nodemailer";
import { env } from "../config/env.js";

interface SendInviteEmailInput {
  to: string;
  ownerName: string;
  shopName: string;
  inviteUrl: string;
  expiresAt: Date;
}

function createTransporter() {
  if (!env.smtp.isConfigured) {
    return null;
  }

  return nodemailer.createTransport({
    host:   env.smtp.host,
    port:   env.smtp.port,
    secure: env.smtp.port === 465,
    auth: { user: env.smtp.user!, pass: env.smtp.pass! },
  });
}

export async function sendInviteEmail(input: SendInviteEmailInput): Promise<void> {
  const transporter = createTransporter();
  if (!transporter) {
    console.warn("SMTP is not configured; invite email was skipped.");
    return;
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
}
