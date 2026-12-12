import { describe, expect, it, vi } from "vitest";

const { prisma } = vi.hoisted(() => ({ prisma: {
  shop: { findMany: vi.fn(), count: vi.fn() },
  $transaction: vi.fn(),
} }));
vi.mock("../../config/prisma.js", () => ({ prisma }));
import { CustomerShopsRepository } from "../../customer/shops/shops.repository.js";

describe("shop browsing", () => {
  it("returns the page and count with matching filters without opening a transaction", async () => {
    const shops = [{ id: "shop-1" }];
    prisma.shop.findMany.mockResolvedValue(shops);
    prisma.shop.count.mockResolvedValue(8);
    const result = await CustomerShopsRepository.findActiveShops(
      { zoneId: { in: ["zone-1"] } }, { skip: 2, take: 3, ids: ["shop-1"] },
    );
    expect(result).toEqual([shops, 8]);
    const query = prisma.shop.findMany.mock.calls[0]?.[0];
    expect(query).toMatchObject({ skip: 2, take: 3, where: {
      status: "active", deletedAt: null, profile: { zoneId: { in: ["zone-1"] } }, id: { in: ["shop-1"] },
    } });
    expect(prisma.shop.count).toHaveBeenCalledWith({ where: query.where });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});
