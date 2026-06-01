import { prisma } from "../../config/prisma.js";

type PlatformAdminState = {
  emailNotifications: boolean;
  autoApproveShops: boolean;
};

const defaults: PlatformAdminState = {
  emailNotifications: true,
  autoApproveShops: false,
};

let cachedState: PlatformAdminState | null = null;

async function loadFromDb(): Promise<PlatformAdminState> {
  try {
    const settings = await prisma.platformSettings.findFirst({ orderBy: { updatedAt: "desc" } });
    if (!settings) {
      const created = await prisma.platformSettings.create({ data: defaults });
      return {
        emailNotifications: created.emailNotifications,
        autoApproveShops: created.autoApproveShops,
      };
    }
    return {
      emailNotifications: settings.emailNotifications,
      autoApproveShops: settings.autoApproveShops,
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
  const existing = await prisma.platformSettings.findFirst({ orderBy: { updatedAt: "desc" } });
  const merged = { ...(cachedState ?? defaults), ...nextState };
  cachedState = { ...merged };

  if (existing) {
    await prisma.platformSettings.update({
      where: { id: existing.id },
      data: {
        emailNotifications: merged.emailNotifications,
        autoApproveShops: merged.autoApproveShops,
      },
    });
  } else {
    await prisma.platformSettings.create({ data: merged });
  }

  return { ...merged };
};

export const invalidatePlatformSettingsCache = () => {
  cachedState = null;
};
