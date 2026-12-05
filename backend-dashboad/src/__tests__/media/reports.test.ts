
import { describe, it, expect, vi } from "vitest";
vi.unmock("../../lib/logger.js");
const mocks = vi.hoisted(() => ({ asset: vi.fn(), create: vi.fn(), list: vi.fn(), sign: vi.fn() }));
vi.mock("../../config/prisma.js", () => ({ prisma: { mediaAsset: { findFirst: mocks.asset, findMany: vi.fn().mockResolvedValue([]) }, mediaReport: { create: mocks.create, findMany: mocks.list } } }));
vi.mock("../../config/supabaseClient.js", () => ({ supabaseAdmin: { storage: { from: () => ({ createSignedUrl: mocks.sign }) } } }));
import { getSignedDocUrl } from "../../features/Upload/privateDocs.js";
import { logger } from "../../lib/logger.js";

describe("private document access and media logs", () => {
  it("creates a five-minute private link and rejects traversal", async () => {
    mocks.sign.mockResolvedValue({ data: { signedUrl: "https://fixture.test/object/sign/file?token=secret" }, error: null });
    expect(await getSignedDocUrl("shop/document.pdf")).toContain("token=secret");
    expect(mocks.sign).toHaveBeenCalledWith("shop/document.pdf", 300);
    await expect(getSignedDocUrl("../document.pdf")).rejects.toMatchObject({ statusCode: 400 });
  });
  it("redacts signed URL query strings and image bytes", () => {
    const output = vi.spyOn(console, "log").mockImplementation(() => {});
    logger.info({ signedUrl: "https://fixture.test/object/sign/image?token=secret", image: Buffer.from("sensitive-photo") }, "Media processed");
    const serialized = String(output.mock.calls.at(-1)?.[0]);
    expect(serialized).not.toContain("secret");
    expect(serialized).not.toContain("sensitive-photo");
    expect(serialized).toContain("redacted");
    output.mockRestore();
  });
});
