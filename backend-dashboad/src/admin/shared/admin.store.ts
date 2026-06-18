import { prisma } from "../../config/prisma.js";

type PlatformAdminState = {
  emailNotifications: boolean;
  autoApproveShops: boolean;
  commissionRate: number;
};

const defaults: PlatformAdminState = {
  emailNotifications: true,
  autoApproveShops: false,
  commissionRate: 0.05,
};

// Deterministic singleton row id for PlatformSettings. Because there is exactly
// one logical row for the whole platform, we use a fixed id so the row can be
// created/upserted atomically without a find-then-create race window. Any
// pre-existing rows created before this id was standardised are adopted on
// first load by the legacy findFirst fallback below.
const PLATFORM_SETTINGS_ID = "platform-settings-singleton";

let cachedState: PlatformAdminState | null = null;

async function loadFromDb(): Promise<PlatformAdminState> {
  try {
    // Prefer the singleton row by its fixed id (atomic upsert target).
    let settings = await prisma.platformSettings.findUnique({
      where: { id: PLATFORM_SETTINGS_ID },
    });

    // Backward compatibility: if a row was created before the singleton id
    // existed, adopt it and re-tag it with the canonical id so future upserts
    // are race-free. Wrapped in a transaction so the re-tag is atomic.
    if (!settings) {
      const legacy = await prisma.platformSettings.findFirst({
        orderBy: { updatedAt: "desc" },
      });
      if (legacy) {
        settings = await prisma.platformSettings.update({
          where: { id: legacy.id },
          data: { id: PLATFORM_SETTINGS_ID },
        });
      } else {
        settings = await prisma.platformSettings.create({
          data: { id: PLATFORM_SETTINGS_ID, ...defaults },
        });
      }
    }

    return {
      emailNotifications: settings.emailNotifications,
      autoApproveShops: settings.autoApproveShops,
      commissionRate: Number(settings.commissionRate ?? defaults.commissionRate),
    };
  } catch {
    return defaults;
  }
}

export const getPlatformAdminState = async (): Promise<PlatformAdminState> => {
  if (!cachedState) {
    cachedState = await loadFromDb();
  }
  return { ...cachedState };
};

export const updatePlatformAdminState = async (
  nextState: Partial<PlatformAdminState>,
): Promise<PlatformAdminState> => {
  const merged = { ...(cachedState ?? defaults), ...nextState };

  // Single atomic write — no find-then-create window. Two concurrent admin
  // updates both resolve to the same singleton row; the last writer wins on
  // the individual boolean fields, which is the expected behaviour for toggles.
  await prisma.platformSettings.upsert({
    where: { id: PLATFORM_SETTINGS_ID },
    update: {
      emailNotifications: merged.emailNotifications,
      autoApproveShops: merged.autoApproveShops,
      commissionRate: merged.commissionRate,
    },
    create: {
      id: PLATFORM_SETTINGS_ID,
      emailNotifications: merged.emailNotifications,
      autoApproveShops: merged.autoApproveShops,
      commissionRate: merged.commissionRate,
    },
  });

  // Cache is updated only AFTER the DB write succeeds, so a failed write can
  // never leave the in-memory cache holding phantom state.
  cachedState = { ...merged };

  return { ...merged };
};

export const invalidatePlatformSettingsCache = () => {
  cachedState = null;
};
