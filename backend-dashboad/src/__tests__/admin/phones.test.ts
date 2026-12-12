import { beforeEach, describe, expect, it, vi } from "vitest";

const { findUnique, create, deleteFn } = vi.hoisted(() => ({
  findUnique: vi.fn(),
  create: vi.fn(),
  deleteFn: vi.fn(),
}));

vi.mock("../../config/prisma.js", () => ({
  prisma: {
    blockedPhone: { findUnique, create, delete: deleteFn },
  },
}));

import { assertPhoneNotBlocked } from "../../customer/orders/phoneBlock.js";
import phonesService from "../../admin/phones/phones.service.js";

beforeEach(() => vi.resetAllMocks());

describe("assertPhoneNotBlocked", () => {
  it("does nothing for a missing phone", async () => {
    await expect(assertPhoneNotBlocked(null)).resolves.toBeUndefined();
    await expect(assertPhoneNotBlocked(undefined)).resolves.toBeUndefined();
    expect(findUnique).not.toHaveBeenCalled();
  });

  it("allows a phone that is not on the block list", async () => {
    findUnique.mockResolvedValueOnce(null);
    await expect(assertPhoneNotBlocked("+923001234567")).resolves.toBeUndefined();
    expect(findUnique).toHaveBeenCalledWith({
      where: { phone: "+923001234567" },
      select: { id: true },
    });
  });

  it("rejects a blocked phone", async () => {
    findUnique.mockResolvedValueOnce({ id: "blocked-1" });
    await expect(assertPhoneNotBlocked("+923001234567")).rejects.toMatchObject({
      statusCode: 403,
      code: "PHONE_BLOCKED",
    });
  });
});

describe("admin blocked-phone service", () => {
  it("normalises the phone before blocking", async () => {
    findUnique.mockResolvedValueOnce(null);
    create.mockImplementation(async ({ data }: { data: unknown }) => data);

    const result = await phonesService.createBlockedPhone(
      { phone: "0300 1234567", reason: "  COD abuse  " },
      "admin-1",
    );

    expect(findUnique).toHaveBeenCalledWith({
      where: { phone: "+923001234567" },
      select: { id: true },
    });
    expect(create).toHaveBeenCalledWith({
      data: {
        phone: "+923001234567",
        reason: "COD abuse",
        createdById: "admin-1",
      },
    });
    expect(result).toMatchObject({ phone: "+923001234567", reason: "COD abuse" });
  });

  it("rejects an invalid phone", async () => {
    await expect(
      phonesService.createBlockedPhone({ phone: "12345" }),
    ).rejects.toMatchObject({ statusCode: 422, code: "INVALID_PHONE" });
    expect(create).not.toHaveBeenCalled();
  });

  it("rejects a phone that is already blocked", async () => {
    findUnique.mockResolvedValueOnce({ id: "blocked-1" });
    await expect(
      phonesService.createBlockedPhone({ phone: "03001234567" }),
    ).rejects.toMatchObject({ statusCode: 409, code: "PHONE_ALREADY_BLOCKED" });
    expect(create).not.toHaveBeenCalled();
  });

  it("unblocks an existing phone and reports the number", async () => {
    findUnique.mockResolvedValueOnce({ id: "blocked-1", phone: "+923001234567" });
    deleteFn.mockResolvedValueOnce({});

    await expect(phonesService.removeBlockedPhone("blocked-1")).resolves.toEqual({
      id: "blocked-1",
      phone: "+923001234567",
    });
  });

  it("404s when unblocking an unknown id", async () => {
    findUnique.mockResolvedValueOnce(null);
    await expect(phonesService.removeBlockedPhone("missing")).rejects.toMatchObject({
      statusCode: 404,
    });
    expect(deleteFn).not.toHaveBeenCalled();
  });
});
