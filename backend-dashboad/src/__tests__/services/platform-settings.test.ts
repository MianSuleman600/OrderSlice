import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  find: vi.fn(), fallback: vi.fn(), update: vi.fn(), create: vi.fn(),
  recipients: vi.fn(), send: vi.fn(), lock: vi.fn(),
}));
vi.mock("../../config/prisma.js", () => {
  const db = {
    $executeRaw: mocks.lock,
    platformSettings: {
      findUnique: mocks.find, findFirst: mocks.fallback,
      update: mocks.update, create: mocks.create,
    },
    user: { findMany: mocks.recipients },
  };
  return { prisma: { ...db, $transaction: (callback: (tx: typeof db) => unknown) => callback(db) } };
});
vi.mock("../../config/env.js", () => ({ env: { smtp: { isConfigured: true, from: "system@example.test" } } }));
vi.mock("../../utils/mailTransport.js", () => ({ createMailTransport: () => ({ sendMail: mocks.send }) }));

import { getPlatformAdminState, updatePlatformAdminState } from "../../admin/shared/admin.store.js";
import { notifyOperations } from "../../admin/shared/operations-email.js";

const original = { id: "platform-settings-singleton", emailNotifications: false, autoApproveShops: true, commissionRate: 0.08 };

describe("platform settings", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.find.mockResolvedValue(original);
  });

  it("uses the database on every read, including when another process updates the row", async () => {
    expect(await getPlatformAdminState()).toEqual({ emailNotifications: false, autoApproveShops: true, commissionRate: 0.08 });
    mocks.find.mockResolvedValue({ ...original, commissionRate: 0.12 });
    expect((await getPlatformAdminState()).commissionRate).toBe(0.12);
    expect(mocks.find).toHaveBeenCalledTimes(2);
  });

  it("adopts a legacy row and writes only the fields requested by the admin", async () => {
    mocks.find.mockResolvedValue(null);
    mocks.fallback.mockResolvedValue({ ...original, id: "legacy-row" });
    mocks.update.mockResolvedValue({ ...original, autoApproveShops: false });
    const updated = await updatePlatformAdminState({ autoApproveShops: false });
    expect(mocks.lock).toHaveBeenCalledOnce();
    expect(mocks.update).toHaveBeenCalledWith({
      where: { id: "legacy-row" }, data: { id: original.id, autoApproveShops: false },
    });
    expect(updated).toEqual({ emailNotifications: false, autoApproveShops: false, commissionRate: 0.08 });
  });

  it("honors the email switch and sends only to explicitly assigned Platform and Operations staff", async () => {
    await notifyOperations("New lead", "Review the lead");
    expect(mocks.recipients).not.toHaveBeenCalled();
    expect(mocks.send).not.toHaveBeenCalled();

    mocks.find.mockResolvedValue({ ...original, emailNotifications: true });
    mocks.recipients.mockResolvedValue([{ email: "ops@example.test" }]);
    await notifyOperations("New lead", "Review the lead");
    expect(mocks.recipients).toHaveBeenCalledWith({
      where: { role: "admin", adminAccess: { in: ["platform", "operations"] }, profile: { isNot: null } },
      select: { email: true },
    });
    expect(mocks.send).toHaveBeenCalledWith({
      from: "system@example.test", bcc: ["ops@example.test"], subject: "New lead", text: "Review the lead",
    });
  });
});
