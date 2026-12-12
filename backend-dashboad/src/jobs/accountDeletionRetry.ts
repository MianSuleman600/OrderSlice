// src/jobs/accountDeletionRetry.ts
//
// Finishes customer deletions that were interrupted between
// `pending_deletion` and the final anonymization step (process crash,
// Supabase error, network blip). Safe to run as often as needed —
// completeAccountDeletion() is idempotent.

import { pathToFileURL } from "node:url";
import { prisma } from "../config/prisma.js";
import { logger } from "../lib/logger.js";
import { completeAccountDeletion } from "../customer/users/users.service.js";

const BATCH_SIZE = 50;

export async function runAccountDeletionRetry(): Promise<{
  processed: number;
  completed: number;
  failed: number;
}> {
  const stuck = await prisma.customer.findMany({
    where:   { status: "pending_deletion" },
    select:  { id: true, profile: { select: { userId: true } } },
    orderBy: { updatedAt: "asc" },
    take:    BATCH_SIZE,
  });

  let completed = 0;
  let failed = 0;

  for (const customer of stuck) {
    const userId = customer.profile?.userId;
    if (!userId) {
      failed++;
      logger.error({ customerId: customer.id }, "Pending deletion has no profile/user row");
      continue;
    }

    try {
      await completeAccountDeletion(userId, customer.id);
      completed++;
    } catch (err) {
      failed++;
      logger.error(
        { err, customerId: customer.id, userId },
        "Account deletion retry failed — will try again next run",
      );
    }
  }

  if (stuck.length > 0) {
    logger.info({ ...{ processed: stuck.length, completed, failed } }, "Account deletion retry finished");
  }

  return { processed: stuck.length, completed, failed };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const result = await runAccountDeletionRetry();
    console.log(JSON.stringify(result, null, 2));
  } catch (err) {
    logger.error({ err }, "Account deletion retry job failed");
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}
