import { AppError } from "../src/utils/AppError.js";

const BATCH_SIZE = 100;

function decodeAvatar(value: string): Buffer {
  const encoded = /^data:image\/[\w.+-]+;base64,([A-Za-z0-9+/]+={0,2})$/i.exec(value)?.[1];
  if (!encoded) throw new AppError("Invalid image data URL", 415, "INVALID_DATA_URL");

  const buffer = Buffer.from(encoded, "base64");
  if (buffer.toString("base64") !== encoded) {
    throw new AppError("Invalid base64 image data", 415, "INVALID_DATA_URL");
  }
  return buffer;
}

async function main() {
  const args = process.argv.slice(2);
  if (args.includes("--help")) {
    console.log("Usage: tsx scripts/migrate-admin-base64-avatars.ts [--dry-run | --apply]");
    return;
  }
  if (args.length > 1 || args.some(arg => arg !== "--dry-run" && arg !== "--apply")) {
    throw new Error("Use --dry-run (default) or --apply.");
  }
  const apply = args[0] === "--apply";
  const { prisma } = await import("../src/config/prisma.js");

  const candidates = { user: { role: "admin" as const }, avatarUrl: { startsWith: "data:image/" } };
  try {
    if (!apply) {
      const count = await prisma.profile.count({ where: candidates });
      console.log(`Dry run. ${count} admin avatars match. Use --apply to migrate them.`);
      return;
    }
    const { uploadAdminProfileImage } = await import("../src/features/Upload/upload.service.js");
    const { markProfileMediaAttached } = await import("../src/features/Upload/media.repository.js");

    let after: string | undefined;
    let migrated = 0;
    let skipped = 0;
    let failed = 0;

    for (;;) {
      const batch = await prisma.profile.findMany({
        where: { ...candidates, userId: after === undefined ? undefined : { gt: after } },
        orderBy: { userId: "asc" },
        take: BATCH_SIZE,
        select: { userId: true, avatarUrl: true },
      });
      if (batch.length === 0) break;

      for (const { userId, avatarUrl } of batch) {
        after = userId;
        if (!avatarUrl) continue;
        try {
          const { url, key, assetId } = await uploadAdminProfileImage(userId, "avatar", decodeAvatar(avatarUrl));
          const { count } = await prisma.$transaction(async tx => {
            const result = await tx.profile.updateMany({
              where: { userId, ...candidates, avatarUrl },
              data: { avatarUrl: url },
            });
            if (result.count === 1) await markProfileMediaAttached(tx, assetId);
            return result;
          });
          if (count === 1) {
            migrated += 1;
          } else {
            skipped += 1;
            console.warn(`Skipped ${userId} because the profile changed during migration. Uploaded key: ${key}`);
          }
        } catch (error) {
          failed += 1;
          const code = error instanceof AppError ? error.code : "MIGRATION_FAILED";
          console.error(`Could not migrate ${userId} (${code}).`);
        }
      }
    }

    const remaining = await prisma.profile.count({ where: candidates });
    console.log({ migrated, skipped, failed, remaining });
    if (failed || remaining) process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}

main().catch(() => {
  console.error("Migration could not run. Check the arguments and database configuration, or use --help.");
  process.exitCode = 1;
});
