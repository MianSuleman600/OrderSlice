
import { writeFile } from "node:fs/promises";
import { parseArgs } from "node:util";
import { pathToFileURL } from "node:url";
import { z } from "zod";
import type { Prisma } from "../generated/prisma/client.js";
import { ALLOWED_FOLDERS, type MediaProfileName } from "../src/features/Upload/media.config.js";
import type { MediaOwner } from "../src/features/Upload/upload.service.js";
import { AppError } from "../src/utils/AppError.js";

const BATCH_SIZE = 50;
const legacyFolders = new Set<string>([...ALLOWED_FOLDERS, "avatar", "cover"]);
const MAX_BYTES = 25 * 1024 * 1024;
const REPORT_PATH = "migration-report.json";
const catalogSelect = { id: true, shopId: true, imageUrl: true } as const;
type Persist = (tx: Prisma.TransactionClient, assetId: string, url: string) => Promise<{ count: number }>;
type Candidate = {
  id: string;
  field: string;
  source: string;
  owner: MediaOwner;
  directory: string;
  profile: MediaProfileName;
  persist: Persist;
};
type CatalogRow = { id: string; shopId: string; imageUrl: string | null };

function shopImage(row: { id: string; shopId: string }, field: string, source: string, profile: MediaProfileName, persist: Persist): Candidate {
  return {
    id: row.id, field, source, profile, persist,
    owner: { ownerType: "SHOP", ownerId: row.shopId },
    directory: "shops/" + row.shopId + "/" + profile,
  };
}

function catalogImage(row: CatalogRow, model: string, profile: MediaProfileName, persist: Persist) {
  return shopImage(row, model + ".imageUrl", row.imageUrl ?? "", profile, persist);
}

function sourceLabel(source: string) {
  if (/^data:/i.test(source)) return "data URL";
  if (URL.canParse(source)) {
    const url = new URL(source);
    return /^https?:$/.test(url.protocol) ? url.origin + url.pathname : url.protocol;
  }
  return source.split(/[?#]/, 1)[0];
}

function objectKey(source: string, candidate: Candidate, mediaStorageKey: (url: string) => string | undefined) {
  const encoded = URL.canParse(source)
    ? mediaStorageKey(source)
    : source.split(/[?#]/, 1)[0]?.replace(/^\/?(?:storage\/v1\/object\/public\/shop-images\/|shop-images\/)?/, "");
  if (!encoded) return;
  // Decode segments individually so encoded separators cannot change ownership or path.
  const parts = encoded.split("/").map(segment => decodeURIComponent(segment));
  if (parts.some(part => !part || part === "." || part === ".." || /[/\\\u0000-\u001f]/.test(part))) return;
  const [scope, ownerId, folder] = parts;
  if (scope === "shops" || scope === "customers" || scope === "admins") {
    const expectedScope = { SHOP: "shops", CUSTOMER: "customers", ADMIN: "admins" }[candidate.owner.ownerType];
    if (scope !== expectedScope || ownerId !== candidate.owner.ownerId || parts.length < 4) return;
    if (!folder || !legacyFolders.has(folder)) return;
  } else if (parts.length < 2 || !scope || !legacyFolders.has(scope)) {
    return;
  }
  return parts.join("/");
}

export async function migrateLegacyMedia({ apply, shop, limit, reportPath = REPORT_PATH }: {
  apply: boolean; shop?: string; limit: number; reportPath?: string;
}) {
  const { prisma } = await import("../src/config/prisma.js");
  const { supabaseAdmin } = await import("../src/config/supabaseClient.js");
  const { MEDIA_BUCKET, mediaStorageKey } = await import("../src/features/Upload/media.url.js");
  const { markProfileMediaAttached } = await import("../src/features/Upload/media.repository.js");
  const { storeImage } = await import("../src/features/Upload/upload.service.js");

  const fields = (after: string | undefined) => ({
    ...(after && { id: { gt: after } }),
    ...(shop && { shopId: shop }),
  });
  const catalogWhere = (after: string | undefined) => ({ ...fields(after), imageAssetId: null, imageUrl: { not: "" } });
  const page = { take: BATCH_SIZE, orderBy: { id: "asc" as const } };
  const batches: ((after?: string) => Promise<Candidate[]>)[] = [
    async after => (await prisma.menuItem.findMany({ ...page, where: catalogWhere(after), select: catalogSelect }))
      .map(row => catalogImage(row, "MenuItem", "menu-items", (tx, assetId, url) => tx.menuItem.updateMany({
        where: { id: row.id, shopId: row.shopId, imageAssetId: null, imageUrl: row.imageUrl },
        data: { imageAssetId: assetId, imageUrl: url },
      }))),
    async after => (await prisma.category.findMany({ ...page, where: catalogWhere(after), select: catalogSelect }))
      .map(row => catalogImage(row, "Category", "categories", (tx, assetId, url) => tx.category.updateMany({
        where: { id: row.id, shopId: row.shopId, imageAssetId: null, imageUrl: row.imageUrl },
        data: { imageAssetId: assetId, imageUrl: url },
      }))),
    async after => (await prisma.banner.findMany({ ...page, where: catalogWhere(after), select: catalogSelect }))
      .map(row => catalogImage(row, "Banner", "banners", (tx, assetId, url) => tx.banner.updateMany({
        where: { id: row.id, shopId: row.shopId, imageAssetId: null, imageUrl: row.imageUrl },
        data: { imageAssetId: assetId, imageUrl: url },
      }))),
    async after => (await prisma.deal.findMany({ ...page, where: catalogWhere(after), select: catalogSelect }))
      .map(row => catalogImage(row, "Deal", "deals", (tx, assetId, url) => tx.deal.updateMany({
        where: { id: row.id, shopId: row.shopId, imageAssetId: null, imageUrl: row.imageUrl },
        data: { imageAssetId: assetId, imageUrl: url },
      }))),
    ...(["logo", "banner"] as const).map(kind => async (after?: string) => {
      const urlField = kind === "logo" ? "logoUrl" : "bannerUrl";
      const assetField = kind === "logo" ? "logoAssetId" : "bannerAssetId";
      const rows = await prisma.shopProfile.findMany({
        ...page, where: { ...fields(after), [assetField]: null, [urlField]: { not: "" } },
        select: { id: true, shopId: true, logoUrl: true, bannerUrl: true },
      });
      return rows.map(row => shopImage(row, "ShopProfile." + urlField, row[urlField] ?? "", "shop-branding", (tx, assetId, url) =>
        tx.shopProfile.updateMany({
          where: { id: row.id, shopId: row.shopId, [assetField]: null, [urlField]: row[urlField] },
          data: { [assetField]: assetId, [urlField]: url },
        })));
    }),
    async after => {
      const rows = await prisma.profile.findMany({
        ...page,
        where: { ...(after && { id: { gt: after } }), avatarAssetId: null, avatarUrl: { not: "" }, ...(shop && { shops: { id: shop } }) },
        select: { id: true, avatarUrl: true, userId: true, user: { select: { role: true } },
          customer: { select: { id: true } }, shops: { select: { id: true } } },
      });
      return rows.map(row => {
        const owner: MediaOwner = row.user.role === "admin" ? { ownerType: "ADMIN", ownerId: row.userId }
          : row.user.role === "owner" ? { ownerType: "SHOP", ownerId: row.shops?.id ?? "" }
          : { ownerType: "CUSTOMER", ownerId: row.customer?.id ?? "" };
        const directory = owner.ownerType === "ADMIN" ? "admins/" + owner.ownerId + "/avatar"
          : (owner.ownerType === "SHOP" ? "shops/" : "customers/") + owner.ownerId + "/general";
        return {
          id: row.id, field: "Profile.avatarUrl", source: row.avatarUrl ?? "", owner, directory, profile: "avatar",
          persist: (tx, assetId, url) => tx.profile.updateMany({
            where: { id: row.id, userId: row.userId, avatarAssetId: null, avatarUrl: row.avatarUrl,
              user: { role: row.user.role },
              ...(owner.ownerType === "SHOP" && { shops: { id: owner.ownerId } }),
              ...(owner.ownerType === "CUSTOMER" && { customer: { id: owner.ownerId } }),
            },
            data: { avatarAssetId: assetId, avatarUrl: url },
          }),
        };
      });
    },
  ];

  const counts = { ready: 0, migrated: 0, skipped: 0, failed: 0, changed: 0 };
  const review: Array<{ field: string; id: string; source?: string; reason: string }> = [];
  let attempted = 0;
  try {
    scan: for (const nextBatch of batches) {
      let after: string | undefined;
      for (;;) {
        const batch = await nextBatch(after);
        for (const candidate of batch) {
          const identity = { field: candidate.field, id: candidate.id };
          try {
            const key = objectKey(candidate.source, candidate, mediaStorageKey);
            if (!key || !candidate.owner.ownerId) {
              counts.skipped++;
              review.push({ ...identity, source: sourceLabel(candidate.source),
                reason: !candidate.owner.ownerId ? "owner-missing" :
                  URL.canParse(candidate.source) && !mediaStorageKey(candidate.source) ? "external-or-unsupported-url" : "unrecognized-storage-key",
              });
              continue;
            }
            attempted++;
            if (!apply) {
              counts.ready++;
            } else {
              // Admin avatars from the earlier rollout may already have variants but no relation.
              const managedKey = key.replace(/\/\d+\.(?:webp|jpg)$/, "");
              const existing = candidate.owner.ownerType === "ADMIN" && managedKey !== key ? await prisma.mediaAsset.findFirst({
                where: { baseKey: managedKey, ...candidate.owner, folder: candidate.profile, status: "ATTACHED" },
                select: { id: true },
              }) : null;
              let assetId: string;
              let url: string;
              if (existing) {
                assetId = existing.id;
                url = candidate.source;
              } else {
                const { data, error } = await supabaseAdmin.storage.from(MEDIA_BUCKET)
                  .download(key, {}, { signal: AbortSignal.timeout(30_000) }).asStream();
                if (error || !data) throw new AppError("Unable to download source object", 502, "DOWNLOAD_FAILED");
                const reader = data.getReader();
                const chunks: Uint8Array[] = [];
                let bytes = 0;
                try {
                  for (;;) {
                    const chunk = await reader.read();
                    if (chunk.done) break;
                    bytes += chunk.value.byteLength;
                    if (bytes > MAX_BYTES) {
                      await reader.cancel();
                      throw new AppError("Legacy image exceeds the download limit", 413, "FILE_TOO_LARGE");
                    }
                    chunks.push(chunk.value);
                  }
                } finally {
                  reader.releaseLock();
                }
                const uploaded = await storeImage(candidate.owner, candidate.directory, candidate.profile, Buffer.concat(chunks), { allowSmall: true });
                assetId = uploaded.assetId;
                url = uploaded.url;
              }
              const updated = await prisma.$transaction(async tx => {
                const { count } = await candidate.persist(tx, assetId, url);
                if (count && !existing) await markProfileMediaAttached(tx, assetId);
                return count;
              });
              if (updated) counts.migrated++;
              else {
                counts.changed++;
                review.push({ ...identity, reason: "record-changed-during-migration" });
              }
            }
          } catch (error) {
            counts.failed++;
            review.push({ ...identity, reason: error instanceof AppError ? error.code : "MIGRATION_FAILED" });
          }
          if (attempted >= limit) break scan;
        }
        if (batch.length < BATCH_SIZE) break;
        after = batch.at(-1)?.id;
      }
    }
  } finally {
    await writeFile(reportPath, JSON.stringify({ dryRun: !apply, shop: shop ?? null, counts, review }, null, 2) + "\n");
  }
  return counts;
}

async function main() {
  const { values } = parseArgs({ options: {
    "dry-run": { type: "boolean" }, apply: { type: "boolean" }, shop: { type: "string" },
    limit: { type: "string" }, help: { type: "boolean" },
  } });
  if (values.help) {
    console.log("Usage: npm run media:migrate-legacy -- [--dry-run | --apply] [--shop <uuid>] [--limit <count>]");
    return;
  }
  if (values.apply && values["dry-run"]) throw new Error("Choose either --dry-run or --apply.");
  const shop = z.uuid().optional().parse(values.shop);
  const limit = values.limit === undefined ? Infinity : z.coerce.number().int().positive().max(Number.MAX_SAFE_INTEGER).parse(values.limit);
  const { prisma } = await import("../src/config/prisma.js");
  try {
    const counts = await migrateLegacyMedia({ apply: values.apply === true, shop, limit });
    console.log({ dryRun: !values.apply, counts, report: REPORT_PATH });
    if (counts.failed) process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main().catch(error => {
    // Avoid printing provider URLs, credentials or image data from database errors.
    if (error instanceof z.ZodError) console.error("Use a shop UUID and a positive integer limit.");
    else console.error("Legacy migration could not run. Check arguments and database configuration. Use --help for usage.");
    process.exitCode = 1;
  });
}
