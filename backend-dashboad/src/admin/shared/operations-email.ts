import { env } from "../../config/env.js";
import { prisma } from "../../config/prisma.js";
import { logger } from "../../lib/logger.js";
import { createMailTransport } from "../../utils/mailTransport.js";
import { getPlatformAdminState } from "./admin.store.js";

export async function notifyOperations(subject: string, text: string) {
  try {
    if (!env.smtp?.isConfigured || !(await getPlatformAdminState()).emailNotifications) return;
    const recipients = await prisma.user.findMany({
      where: { role: "admin", adminAccess: { in: ["platform", "operations"] }, profile: { isNot: null } },
      select: { email: true },
    });
    if (!recipients.length) return;
    await createMailTransport()?.sendMail({
      from: env.smtp.from, bcc: recipients.map(user => user.email), subject, text,
    });
  } catch {
    logger.warn({ event: subject }, "Operations email could not be sent");
  }
}
