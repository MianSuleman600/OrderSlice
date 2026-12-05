import { once } from "node:events";
import type { Server } from "node:http";
import express from "express";
import request from "supertest";
import sharp from "sharp";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const { upload, remove, profile, admin, media, lock, lockedProfile, mediaEnv } = vi.hoisted(() => ({
  remove: vi.fn(),
  media: { aggregate: vi.fn(), create: vi.fn(), update: vi.fn(), findFirst: vi.fn(), findUnique: vi.fn(), updateMany: vi.fn(), updateManyAndReturn: vi.fn(), deleteMany: vi.fn() },
  lock: vi.fn(),
  lockedProfile: vi.fn(),
  mediaEnv: { publicBaseUrl: undefined as string | undefined, shopQuotaBytes: 500 * 1024 * 1024 },
  profile: { findUnique: vi.fn(), upsert: vi.fn(), update: vi.fn() },
  admin: { findUnique: vi.fn(), update: vi.fn() },
  upload: vi.fn<(key: string, data: Buffer, options: object) => Promise<{ error: Error | null }>>(),
}));

vi.mock("../../config/supabaseClient.js", () => ({
  supabaseAdmin: {
    storage: {
      from: () => ({
        upload,
        remove,
      }),
    },
  },
}));

vi.mock("../../config/env.js", () => ({
  env: { isDev: false, monitoring: { isConfigured: false }, supabase: { url: "https://example.test" }, media: mediaEnv },
}));

vi.mock("../../config/prisma.js", () => {
  const db = { user: admin, profile, mediaAsset: media, $executeRaw: lock, $queryRaw: lockedProfile };
  return { prisma: { ...db, $transaction: (run: (tx: typeof db) => Promise<unknown>) => run(db) } };
});

import adminProfileRouter from "../../admin/profile/profile.route.js";
import customerUsersRouter from "../../customer/users/users.route.js";
import uploadRouter from "../../features/Upload/upload.routes.js";
import errorMiddleware from "../../middleware/errorMiddleware.js";
import { teardownRateLimiter } from "../../middleware/rateLimiter.js";
import { mediaSrcSet, mediaUrl } from "../../features/Upload/media.url.js";

const app = express();
app.use(express.json());
app.use("/api/v1/admin", (req, _res, next) => {
  req.user = { id: "admin-a", role: "admin", email: "admin@example.test", fullName: "Admin", emailVerified: true };
  next();
}, adminProfileRouter);
app.use("/api/v1/customer/users", (req, _res, next) => {
  req.user = { id: "user-a", customerId: "customer-a", role: "customer", email: null, fullName: null, emailVerified: true };
  next();
}, customerUsersRouter);
app.use("/api/v1", (req, _res, next) => {
  req.shopId = req.get("x-test-shop") ?? "shop-a";
  next();
}, uploadRouter);
app.use(errorMiddleware);

const endpoint = "/api/v1/upload/image";
let server: Server;

beforeAll(async () => {
  server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
});

afterAll(async () => {
  teardownRateLimiter();
  if (server?.listening) {
    await new Promise<void>((resolve, reject) => {
      server.close(error => error ? reject(error) : resolve());
    });
  }
});

function png(width: number, height: number) {
  return sharp({ create: { width, height, channels: 4, background: "#ff000080" } }).png().toBuffer();
}

const imageTimeout = 30_000;

const publicPrefix = "https://example.test/storage/v1/object/public/shop-images/";
const assetId = "c000000000000000000000001";

beforeEach(() => {
  teardownRateLimiter();
  upload.mockReset().mockResolvedValue({ error: null });
  remove.mockReset().mockResolvedValue({ error: null });
  lock.mockReset();
  for (const mock of Object.values(media)) mock.mockReset();
  media.aggregate.mockResolvedValue({ _sum: { bytes: null } });
  media.create.mockResolvedValue({ id: assetId });
  media.update.mockImplementation(async ({ data }) => ({ id: assetId, baseKey: data.baseKey }));
  media.updateMany.mockResolvedValue({ count: 1 });
  media.findUnique.mockImplementation(async () => {
    const draft = media.create.mock.calls.at(-1)?.[0].data;
    return draft ? { ...draft, id: assetId, baseKey: media.update.mock.calls.at(-1)?.[0].data.baseKey, attachedAt: null } : null;
  });
  media.updateManyAndReturn.mockImplementation(async ({ data }) => [{ ...await media.findUnique(), ...data }]);
  mediaEnv.publicBaseUrl = undefined;
  mediaEnv.shopQuotaBytes = 500 * 1024 * 1024;
});

describe("Image processing and upload validation", () => {
  it.each([6, 8])("applies EXIF orientation %i before resizing and strips metadata", async orientation => {
    const photo = await sharp({ create: { width: 2400, height: 1200, channels: 3, background: "red" } })
      .withMetadata({ orientation }).jpeg().toBuffer();
    const response = await request(server).post(`${endpoint}?folder=banners`)
      .field("folder", "categories").field("shopId", "other-shop")
      .attach("file", photo, "portrait.jpg").expect(200);

    const [key, data, options] = upload.mock.calls[0]!;
    expect(key).toMatch(/^shops\/shop-a\/banners\//);
    expect(options).toEqual({ contentType: "image/webp", cacheControl: "31536000", upsert: false });
    expect(response.body.data).toMatchObject({
      assetId, key: `shops/shop-a/banners/${assetId}`, url: publicPrefix + key,
      width: 640, height: 1280, widths: [640],
      bytes: upload.mock.calls.reduce((sum, [, buffer]) => sum + buffer.length, 0),
    });
    const metadata = await sharp(data).metadata();
    expect(metadata.format).toBe("webp");
    expect(metadata.exif).toBeUndefined();
    expect(metadata.orientation).toBeUndefined();
  }, imageTimeout);

  it("preserves RGBA pixels in a branding image and avoids enlargement", async () => {
    const logo = await png(128, 160);
    await request(server).post(endpoint).field("folder", "shop-branding")
      .attach("file", logo, "logo.png").expect(200);

    const [key, data] = upload.mock.calls[0]!;
    expect(key).toMatch(/^shops\/shop-a\/shop-branding\//);
    const decoded = await sharp(data).raw().toBuffer({ resolveWithObject: true });
    expect(decoded.info).toMatchObject({ width: 128, height: 160, channels: 4 });
    expect(decoded.data).toEqual(await sharp(logo).raw().toBuffer());
  }, imageTimeout);

  it("writes only the first GIF frame and defaults to the general folder", async () => {
    const frameBytes = 200 * 200 * 3;
    const frames = Buffer.alloc(frameBytes * 2, 255);
    frames.fill(0, 0, frameBytes);
    const gif = await sharp(frames, { raw: { width: 200, height: 400, channels: 3, pageHeight: 200 } })
      .gif({ delay: [100, 100] }).toBuffer();
    expect((await sharp(gif).metadata()).pages).toBe(2);

    await request(server).post(endpoint).attach("file", gif, "animated.gif").expect(200);
    const [key, data] = upload.mock.calls[0]!;
    expect(key).toMatch(/^shops\/shop-a\/general\//);
    const decoded = await sharp(data, { animated: true }).raw().toBuffer({ resolveWithObject: true });
    expect(decoded.info).toMatchObject({ width: 200, height: 200 });
    expect(decoded.data[0]).toBe(0);
  }, imageTimeout);

  it.each(["../x", "", "banners&folder=categories"])("rejects the invalid folder %j", async folder => {
    const response = await request(server).post(`${endpoint}?folder=${folder}`)
      .field("folder", "general").attach("file", await png(200, 200), "valid.png").expect(400);
    expect(response.body.error.code).toBe("INVALID_FOLDER");
    expect(upload).not.toHaveBeenCalled();
  });

  it.each([
    [199, 200, "IMAGE_TOO_SMALL"],
    [5001, 200, "IMAGE_TOO_LARGE_DIMENSIONS"],
    [5001, 5000, "IMAGE_TOO_LARGE_DIMENSIONS"],
  ] as const)("rejects %i by %i images", async (width, height, code) => {
    const response = await request(server).post(endpoint)
      .attach("file", await png(width, height), "image.png").expect(422);
    expect(response.body.error.code).toBe(code);
    expect(upload).not.toHaveBeenCalled();
  }, imageTimeout);

  it.each(["file.txt", "file.png"])("rejects unsupported bytes in %s", async name => {
    const response = await request(server).post(endpoint)
      .attach("file", Buffer.from("not an image"), name).expect(415);
    expect(response.body.error.code).toBe("UNSUPPORTED_TYPE");
    expect(upload).not.toHaveBeenCalled();
  });

  it("returns a structured error for files above the upload limit", async () => {
    const limitMB = process.env.VERCEL === "1" ? 4 : 5;
    const response = await request(server).post(endpoint)
      .attach("file", Buffer.alloc(limitMB * 1024 * 1024 + 1), "large.png").expect(413);
    expect(response.body.error.code).toBe("FILE_TOO_LARGE");
    expect(upload).not.toHaveBeenCalled();
  });

  it("maps a storage provider failure to a 502", async () => {
    upload.mockResolvedValueOnce({ error: new Error("storage provider connection failed") });
    const response = await request(server).post(endpoint)
      .attach("file", await png(200, 200), "valid.png").expect(502);
    expect(response.body.error.code).toBe("UPLOAD_FAILED");
  });
});

describe("Phase 2 profile images", () => {
  const base = "/api/v1/admin/profile";
  const customerAvatar = "/api/v1/customer/users/profile/avatar";

  beforeEach(() => {
    profile.findUnique.mockReset();
    profile.upsert.mockReset();
    profile.update.mockReset();
    admin.findUnique.mockReset();
    admin.update.mockReset();
    lockedProfile.mockReset().mockResolvedValue([]);
  });

  it("crops and stores a customer avatar using the authenticated customer", async () => {
    const previous = publicPrefix + "customers/customer-a/general/previous.webp";
    profile.findUnique.mockResolvedValue({ avatarUrl: previous });
    profile.update.mockImplementation(async ({ data }) => ({ ...data, avatarAsset: await media.findUnique() }));

    const response = await request(server).post(customerAvatar)
      .field("customerId", "other-customer").attach("file", await png(320, 280), "avatar.png").expect(200);

    const [key, data] = upload.mock.calls.at(-1)!;
    expect(key).toMatch(/^customers\/customer-a\/general\//);
    expect(response.body.data).toMatchObject({ assetId, width: 256, height: 256, widths: [96, 256] });
    expect(media.updateManyAndReturn).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ id: assetId, ownerType: "CUSTOMER", ownerId: "customer-a" }),
      data: { status: "ATTACHED", attachedAt: expect.any(Date) },
    }));
    expect(await sharp(data).metadata()).toMatchObject({ width: 256, height: 256, format: "webp" });
    expect(profile.update).toHaveBeenCalledWith(expect.objectContaining({
      where: { userId: "user-a" },
      data: expect.objectContaining({ avatarAssetId: assetId, avatarUrl: response.body.data.avatarUrl }),
    }));
  }, imageTimeout);

  it("keeps the customer's previous avatar when storage fails", async () => {
    profile.findUnique.mockResolvedValue({ avatarUrl: publicPrefix + "customers/customer-a/general/previous.webp" });
    upload.mockResolvedValueOnce({ error: new Error("storage offline") });

    const response = await request(server).post(customerAvatar)
      .attach("file", await png(320, 180), "avatar.png").expect(502);

    expect(response.body.error.code).toBe("UPLOAD_FAILED");
    expect(profile.update).not.toHaveBeenCalled();
  }, imageTimeout);

  it("persists admin avatar and cover URLs and reads both after a profile save", async () => {
    const record = { fullName: "Admin", avatarUrl: "data:image/png;base64,b2xk", avatarAssetId: null as string | null, bannerUrl: null as string | null };
    lockedProfile.mockImplementation(async () => [{ ...record }]);
    admin.findUnique.mockResolvedValue({ id: "admin-a", email: "admin@example.test", profile: record });
    const applyProfileUpdate = (update: Partial<typeof record>) => {
      for (const [key, value] of Object.entries(update)) {
        if (value !== undefined) Object.assign(record, { [key]: value });
      }
      return record;
    };
    profile.upsert.mockImplementation(async ({ update }) => applyProfileUpdate(update));
    admin.update.mockImplementation(async ({ data }) => applyProfileUpdate(data.profile.upsert.update));

    const avatar = await request(server).post(base + "/avatar").field("adminId", "other-admin")
      .attach("file", await png(320, 280), "avatar.png").expect(200);
    const cover = await request(server).post(base + "/cover")
      .attach("file", await png(1200, 800), "cover.png").expect(200);
    expect(avatar.body.data).toMatchObject({ key: expect.stringMatching(/^admins\/admin-a\/avatar\//), width: 256, height: 256 });
    expect(cover.body.data.key).toMatch(/^admins\/admin-a\/cover\//);
    const urls = { avatarUrl: avatar.body.data.url, bannerUrl: cover.body.data.url };
    const saved = await request(server).put(base).send({ fullName: "Updated Admin", email: "admin@example.test", avatarUrl: urls.avatarUrl }).expect(200);
    expect(saved.body.data).toMatchObject({ ...urls, fullName: "Updated Admin" });
    expect((await request(server).get(base).expect(200)).body.data).toMatchObject(urls);
    expect(record.avatarAssetId).toBe(assetId);

    await request(server).put(base).send({ fullName: "Updated Admin", email: "admin@example.test", avatarUrl: "" }).expect(200);
    expect(record.avatarAssetId).toBeNull();
    expect(media.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ id: assetId, status: "ATTACHED" }),
      data: { status: "DELETED", deletedAt: expect.any(Date) },
    }));
    expect(remove).not.toHaveBeenCalled();
  }, imageTimeout);

  it("rejects new base64 uploads through the JSON profile endpoint", async () => {
    await request(server).put(base).send({
      fullName: "Admin",
      email: "admin@example.test",
      avatarUrl: "data:image/png;base64,b2xk",
    }).expect(400);
    expect(admin.update).not.toHaveBeenCalled();
  });
});

describe("Media assets", () => {
  it("stores three WebPs, a JPEG fallback, and a pending row with matching srcset widths", async () => {
    const source = await png(1600, 1000);
    const response = await request(server).post(`${endpoint}?folder=menu-items`)
      .attach("file", source, "item.png").expect(200);

    const baseKey = `shops/shop-a/menu-items/${assetId}`;
    const keys = upload.mock.calls.map(([key]) => key);
    expect(keys).toEqual([320, 640, 1280].map(width => `${baseKey}/${width}.webp`).concat(`${baseKey}/1280.jpg`));
    const bytes = upload.mock.calls.reduce((sum, [, data]) => sum + data.length, 0);
    expect(response.body.data).toMatchObject({
      assetId, key: baseKey, url: publicPrefix + keys[2], width: 1280, height: 800,
      bytes, widths: [320, 640, 1280], blurhash: expect.stringMatching(/^.{28}$/),
    });
    expect(media.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        ownerType: "SHOP", ownerId: "shop-a", folder: "menu-items", status: "PENDING",
        widths: [320, 640, 1280], width: 1280, height: 800, bytes, hasJpegFallback: true,
        blurhash: response.body.data.blurhash,
      }),
    }));
    expect(media.update).toHaveBeenCalledWith(expect.objectContaining({ where: { id: assetId }, data: { baseKey } }));
    expect(mediaSrcSet({ baseKey, widths: response.body.data.widths }))
      .toBe([320, 640, 1280].map((width, i) => `${publicPrefix}${keys[i]} ${width}w`).join(", "));

    for (const [key, data, options] of upload.mock.calls) {
      const image = await sharp(data).metadata();
      expect(image.width).toBe(Number(key.match(/\/(\d+)\./)?.[1]));
      expect(options).toMatchObject({ contentType: key.endsWith(".jpg") ? "image/jpeg" : "image/webp", upsert: false });
    }
  }, imageTimeout);

  it("uses a configured CDN base for both URL helpers", () => {
    mediaEnv.publicBaseUrl = "https://cdn.example.test/assets/";
    expect(mediaUrl("shops/shop a/menu-items/asset", 640, "jpg"))
      .toBe("https://cdn.example.test/assets/shops/shop%20a/menu-items/asset/640.jpg");
    expect(mediaSrcSet({ baseKey: "shops/shop-a/menu-items/asset", widths: [320] }))
      .toBe("https://cdn.example.test/assets/shops/shop-a/menu-items/asset/320.webp 320w");
  });

  it("rolls back only after all parallel writes have settled", async () => {
    let completed = 0;
    upload.mockImplementation(async path => {
      if (path.endsWith("/320.webp")) throw new Error("storage offline");
      await new Promise(resolve => setTimeout(resolve, 20));
      completed += 1;
      return { error: null };
    });
    remove.mockImplementation(async () => {
      expect(completed).toBe(3);
      return { error: null };
    });

    const response = await request(server).post(`${endpoint}?folder=menu-items`)
      .attach("file", await png(1600, 1000), "item.png").expect(502);
    expect(response.body.error.code).toBe("UPLOAD_FAILED");
    expect(remove).toHaveBeenCalledWith(upload.mock.calls.map(([key]) => key));
    expect(media.deleteMany).toHaveBeenCalledWith({ where: { id: assetId, status: "PENDING" } });
  }, imageTimeout);

  it("retains the pending record for cleanup when rollback storage removal fails", async () => {
    upload.mockResolvedValue({ error: new Error("storage offline") });
    remove.mockResolvedValue({ error: new Error("storage offline") });
    await request(server).post(endpoint).attach("file", await png(200, 200), "image.png").expect(502);
    expect(remove).toHaveBeenCalledOnce();
    expect(media.deleteMany).not.toHaveBeenCalled();
  }, imageTimeout);

  it("rejects over-quota uploads before creating a pending row or storing media", async () => {
    media.aggregate.mockResolvedValue({ _sum: { bytes: mediaEnv.shopQuotaBytes } });
    const response = await request(server).post(endpoint)
      .attach("file", await png(220, 220), "image.png").expect(409);
    expect(response.body.error.code).toBe("MEDIA_QUOTA_EXCEEDED");
    expect(lock).toHaveBeenCalledOnce();
    expect(media.aggregate).toHaveBeenCalledWith({
      where: { ownerType: "SHOP", ownerId: "shop-a", status: { in: ["PENDING", "ATTACHED"] } },
      _sum: { bytes: true },
    });
    expect(media.create).not.toHaveBeenCalled();
    expect(upload).not.toHaveBeenCalled();
  }, imageTimeout);

  it("limits each shop to 30 upload requests per window", async () => {
    for (let i = 0; i < 30; i += 1) await request(server).post(endpoint).expect(400);
    const throttled = await request(server).post(endpoint).expect(429);
    expect(Number(throttled.headers["retry-after"])).toBeGreaterThan(0);
    await request(server).post(endpoint).set("x-test-shop", "shop-b").expect(400);
  }, imageTimeout);

  it("marks an owned pending base key deleted without removing files in the request", async () => {
    const baseKey = `shops/shop-a/menu-items/${assetId}`;
    media.findFirst.mockResolvedValue({ id: assetId, baseKey, status: "PENDING", widths: [320, 640], width: 640, hasJpegFallback: true });
    await request(server).delete(endpoint).send({ key: baseKey }).expect(200);
    expect(media.findFirst).toHaveBeenCalledWith({ where: { id: assetId, baseKey, ownerType: "SHOP", ownerId: "shop-a", folder: "menu-items" } });
    expect(remove).not.toHaveBeenCalled();
    expect(media.updateMany).toHaveBeenCalledWith({
      where: { id: assetId, status: "PENDING" },
      data: { status: "DELETED", deletedAt: expect.any(Date) },
    });
  });

  it("preserves variants if a caller tries to delete an already released asset", async () => {
    const baseKey = "shops/shop-a/menu-items/" + assetId;
    media.findFirst.mockResolvedValue({ id: assetId, baseKey, status: "DELETED" });
    await request(server).delete(endpoint).send({ key: baseKey }).expect(200);
    expect(remove).not.toHaveBeenCalled();
    expect(media.updateMany).not.toHaveBeenCalled();
  });
});
