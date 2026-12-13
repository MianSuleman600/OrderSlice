import { once } from "node:events";
import type { Server } from "node:http";
import express from "express";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const { media, category, banner, shop, deal, notifications, savedShop, customer } = vi.hoisted(() => ({
  media: { findUnique: vi.fn(), updateManyAndReturn: vi.fn(), updateMany: vi.fn() },
  category: { count: vi.fn(), create: vi.fn(), findUnique: vi.fn(), findFirst: vi.fn(), findMany: vi.fn(), updateMany: vi.fn() },
  banner: { count: vi.fn(), create: vi.fn() },
  shop: { findUnique: vi.fn() },
  deal: { findMany: vi.fn() },
  notifications: { createMany: vi.fn() },
  savedShop: { findMany: vi.fn() },
  customer: { findMany: vi.fn() },
}));

vi.mock("../../config/prisma.js", () => {
  const db = { mediaAsset: media, category, banner, shop, deal, notification: notifications, savedShop, customer, $executeRaw: vi.fn(), $queryRaw: vi.fn() };
  return { prisma: { ...db, $transaction: (run: (tx: typeof db) => Promise<unknown>) => run(db) } };
});
vi.mock("../../config/env.js", () => ({
  env: { isDev: false, monitoring: { isConfigured: false }, supabase: { url: "https://storage.example" }, media: {} },
}));
vi.mock("../../services/quota.service.js", () => ({
  QuotaService: { assertWithinQuota: vi.fn(), assertFeatureEnabled: vi.fn() },
}));
vi.mock("../../middleware/responseCache.js", () => ({ invalidateCache: vi.fn() }));
vi.mock("../../core/realtime/notificationEmitter.js", () => ({ emitNewNotification: vi.fn() }));
vi.mock("../../services/firebase-admin.js", () => ({ sendPushNotification: vi.fn() }));

import categories from "../../features/Menu-items/Category/category.route.js";
import banners from "../../features/banners/banners.route.js";
import promotions from "../../features/notifications/notifications.route.js";
import publicShops from "../../customer/shops/shops.service.js";
import errorMiddleware from "../../middleware/errorMiddleware.js";

const shopA = "13a118c2-b4a4-4a18-bc47-3f72a2193db4";
const shopB = "676da47b-414d-4040-88c6-481ce8a4e4eb";
const categoryId = "218fb93f-bd4d-4c71-a7d6-e1b8539a2401";
const id = "c000000000000000000000001";
const oldAssetId = "c000000000000000000000002";
const legacyUrl = "https://legacy.example/pizza.jpg";
const asset = {
  id, ownerType: "SHOP", ownerId: shopA, folder: "categories", status: "PENDING",
  attachedAt: null, baseKey: `shops/${shopA}/categories/${id}`, widths: [160, 320, 640], width: 640, height: 480,
  blurhash: "a-placeholder", hasJpegFallback: false,
};
const baseUrl = "https://storage.example/storage/v1/object/public/shop-images/";
const app = express();
app.use(express.json());
app.get("/api/v1/customer/shops/:shopId/menu", async (req, res) => {
  res.json(await publicShops.getShopMenu(req.params.shopId));
});
app.use("/api/v1", (req, _res, next) => {
  req.shopId = shopA;
  next();
}, categories, banners, promotions);
app.use(errorMiddleware);

let server: Server;
beforeAll(async () => {
  server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
});
afterAll(async () => {
  await new Promise<void>((resolve, reject) => server.close(err => err ? reject(err) : resolve()));
});

beforeEach(() => {
  vi.resetAllMocks();
  media.findUnique.mockResolvedValue(asset);
  media.updateManyAndReturn.mockImplementation(async ({ data }) => [{ ...await media.findUnique(), ...data }]);
  category.findUnique.mockResolvedValue(null);
  category.count.mockResolvedValue(0);
  category.create.mockImplementation(async ({ data }) => ({ id: categoryId, ...data, imageAsset: asset }));
  category.findFirst.mockResolvedValue({ id: categoryId, shopId: shopA, imageUrl: legacyUrl, imageAssetId: oldAssetId });
  category.updateMany.mockResolvedValue({ count: 1 });
  banner.count.mockResolvedValue(0);
  banner.create.mockImplementation(async ({ data }) => ({ ...data, imageAsset: await media.findUnique() }));
  savedShop.findMany.mockResolvedValue([]);
  customer.findMany.mockResolvedValue([]);
});

describe("catalog image attachment", () => {
  it("returns 403 when an owner submits another shop's asset", async () => {
    media.findUnique.mockResolvedValueOnce({ ...asset, ownerId: shopB });
    const result = await request(server).post("/api/v1/categories").send({ name: "Pizza", imageAssetId: id }).expect(403);
    expect(result.body.error.code).toBe("ASSET_NOT_OWNED");
    expect(category.create).not.toHaveBeenCalled();
    expect(media.updateManyAndReturn).not.toHaveBeenCalled();
  });

  it("returns USE_ASSET_ID for an external URL even with a valid owned asset", async () => {
    const result = await request(server).patch(`/api/v1/categories/${categoryId}`).send({
      imageUrl: "https://external.example/another.jpg", imageAssetId: id,
    }).expect(400);
    expect(result.body.error.code).toBe("USE_ASSET_ID");
    expect(media.updateManyAndReturn).not.toHaveBeenCalled();
    expect(category.updateMany).not.toHaveBeenCalled();
  });

  it("accepts the exact legacy URL on a text-only update", async () => {
    await request(server).patch(`/api/v1/categories/${categoryId}`).send({ name: "New title", imageUrl: legacyUrl }).expect(200);
    expect(category.updateMany.mock.calls[0]?.[0].data).toEqual({ name: "New title" });
    expect(media.findUnique).not.toHaveBeenCalled();
  });

  it.each([{ status: "DELETED" }, { folder: "banners" }])("rejects an unusable asset (%j)", async patch => {
    media.findUnique.mockResolvedValueOnce({ ...asset, ...patch });
    const result = await request(server).post("/api/v1/categories").send({ name: "Pizza", imageAssetId: id }).expect(422);
    expect(result.body.error.code).toBe("ASSET_INVALID");
    expect(category.create).not.toHaveBeenCalled();
  });

  it("derives the legacy URL, exposes responsive metadata, and guards the attach against deletion", async () => {
    const response = await request(server).post("/api/v1/categories").send({ name: "Pizza", imageAssetId: id }).expect(201);
    const largest = baseUrl + asset.baseKey + "/640.webp";
    expect(response.body.data).toMatchObject({
      imageAssetId: id, imageUrl: largest,
      image: { src: largest, width: 640, height: 480, blurhash: asset.blurhash, fallback: null },
    });
    expect(response.body.data.imageAsset).toBeUndefined();
    expect(media.updateManyAndReturn).toHaveBeenCalledWith(expect.objectContaining({
      where: { id, ownerType: "SHOP", ownerId: shopA, folder: "categories", status: { not: "DELETED" } },
      data: { status: "ATTACHED", attachedAt: expect.any(Date) },
    }));
  });

  it("removes an optional category image via an explicit null asset ID", async () => {
    await request(server).patch(`/api/v1/categories/${categoryId}`).send({ imageAssetId: null }).expect(200);
    expect(category.updateMany.mock.calls[0]?.[0].data).toEqual({ imageAssetId: null, imageUrl: null });
  });

  it("scopes banner creation to the authenticated shop despite a body shop ID", async () => {
    media.findUnique.mockResolvedValue({ ...asset, folder: "banners" });
    await request(server).post("/api/v1/banners").send({
      shopId: shopB, title: "Weekend deal", linkType: "none", isActive: true, imageAssetId: id,
    }).expect(201);
    expect(banner.create.mock.calls[0]?.[0].data.shopId).toBe(shopA);
  });

  it("keeps legacy imageUrl and fallback metadata on the public menu", async () => {
    shop.findUnique.mockResolvedValue({ status: "active" });
    deal.findMany.mockResolvedValue([]);
    category.findMany.mockResolvedValue([
      { id: categoryId, name: "Pizza", imageUrl: null, imageAsset: null,
        menuItems: [{ id: "legacy", name: "Margherita", imageUrl: legacyUrl, imageAsset: null }] },
    ]);
    const result = await request(server).get(`/api/v1/customer/shops/${shopA}/menu`).expect(200);
    expect(result.body.categories[0].menuItems[0]).toEqual({
      id: "legacy", name: "Margherita", imageUrl: legacyUrl,
      image: { src: legacyUrl, srcSet: null, width: null, height: null, blurhash: null, fallback: null },
    });
  });

  it("skips recipe and modifier option queries for shop listings only", async () => {
    shop.findUnique.mockResolvedValue({ status: "active" });
    category.findMany.mockResolvedValue([]);
    deal.findMany.mockResolvedValue([]);

    await publicShops.getShopMenu(shopA, true);
    await publicShops.getShopMenu(shopA);

    const listing = category.findMany.mock.calls[0]?.[0].select.menuItems.select;
    const full = category.findMany.mock.calls[1]?.[0].select.menuItems.select;
    expect(listing.recipes).toBe(false);
    expect(listing.modifierGroups.select.options).toBe(false);
    expect(listing.modifierGroups.select.minSelect).toBe(true);
    expect(listing.variants.select.sellingPrice).toBe(true);
    expect(full.recipes.select.ingredients).toBeDefined();
    expect(full.modifierGroups.select.options).toBeDefined();
    expect(deal.findMany).toHaveBeenCalledTimes(2);
  });

  it("keeps base ingredients separate from each published variant recipe", async () => {
    shop.findUnique.mockResolvedValue({ status: "active" });
    deal.findMany.mockResolvedValue([]);
    const recipe = (variantId: string | null, name: string) => ({
      variantId,
      ingredients: [{ inventoryItem: { name, category: "produce", ingredient: null } }],
    });
    category.findMany.mockResolvedValue([{
      id: categoryId, name: "Pizza", imageUrl: null, imageAsset: null,
      menuItems: [{
        id: "pizza", name: "House Pizza", imageUrl: null, imageAsset: null,
        variants: [{ id: "small" }, { id: "large" }],
        recipes: [recipe("small", "Basil"), recipe(null, "Tomato"), recipe("large", "Mushroom"), recipe("hidden", "Onion")],
      }],
    }]);

    const { categories } = await publicShops.getShopMenu(shopA);
    expect(categories[0]?.menuItems[0]).toMatchObject({
      ingredients: [{ name: "Tomato" }],
      variantIngredients: { small: [{ name: "Basil" }], large: [{ name: "Mushroom" }] },
    });
    expect(categories[0]?.menuItems[0]).not.toHaveProperty("variantIngredients.hidden");
  });

  it("validates notification assets against the shop even without recipients", async () => {
    media.findUnique.mockResolvedValueOnce({ ...asset, ownerId: shopB });
    const result = await request(server).post("/api/v1/notifications/send-to-customers")
      .send({ title: "Pizza", message: "Special today", imageAssetId: id }).expect(403);
    expect(result.body.error.code).toBe("ASSET_NOT_OWNED");
    expect(notifications.createMany).not.toHaveBeenCalled();
  });
});
