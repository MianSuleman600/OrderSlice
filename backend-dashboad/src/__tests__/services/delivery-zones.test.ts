import { describe, expect, it } from "vitest";
import { assertDeliveryRadius, deliveryRecipient, normalizePakistaniMobile } from "../../customer/addresses/deliveryAddress.js";
import { updateAddressSchema } from "../../customer/addresses/addresses.schema.js";
import { buildZoneTree, zoneDescendants } from "../../customer/zones/deliveryZones.js";
import { listShopsQuerySchema } from "../../customer/shops/shops.schema.js";
import { logRequestUrl } from "../../utils/logRequestUrl.js";

describe("delivery zone selection", () => {
  it("includes descendants and hides branches with missing or inactive parents", () => {
    const zones = buildZoneTree([
      { id: "area", parentId: "town" }, { id: "town", parentId: "district" },
      { id: "district", parentId: null }, { id: "hidden", parentId: "inactive" },
      { id: "elsewhere", parentId: null },
    ]);
    expect(zoneDescendants(zones, "district")).toEqual(["district", "town", "area"]);
    expect(zoneDescendants(zones, "town")).toEqual(["town", "area"]);
    expect(zoneDescendants(zones, "hidden")).toEqual([]);
  });

  it("accepts legacy queries and requires two valid coordinates for a pin search", () => {
    expect(listShopsQuerySchema.parse({})).toMatchObject({ limit: 20, offset: 0 });
    expect(listShopsQuerySchema.parse({ lat: "31.458", lng: "72.963" })).toMatchObject({ lat: 31.458, lng: 72.963 });
    expect(listShopsQuerySchema.safeParse({ lat: "31.458" }).success).toBe(false);
    expect(listShopsQuerySchema.safeParse({ lat: " ", lng: "72" }).success).toBe(false);
    expect(listShopsQuerySchema.safeParse({ lat: "91", lng: "72" }).success).toBe(false);
  });

  it.each(["dz-aminpur-town", "2b92bbb9-ed67-4940-8928-71f742128b3a"])(
    "accepts delivery zone %s in shop searches and address changes",
    (zoneId) => {
      expect(listShopsQuerySchema.parse({ zoneId }).zoneId).toBe(zoneId);
      expect(updateAddressSchema.parse({ zoneId }).zoneId).toBe(zoneId);
    },
  );

  it("omits precise pins from app request logs while retaining public zone queries", () => {
    const base = "/api/v1/customer/shops";
    expect(logRequestUrl(base + "?lat=31.458&lng=72.963")).toBe(base);
    expect(logRequestUrl(base + "?zoneId=zone")).toBe(base + "?zoneId=zone");
  });
});

describe("delivery checkout", () => {
  const shop = { latitude: 31.458, longitude: 72.963, serviceRadiusKm: 5 };

  it("requires both pins for delivery", () => {
    expect(() => assertDeliveryRadius(null, shop)).toThrow();
    expect(() => assertDeliveryRadius(shop, { latitude: null, longitude: null })).toThrow();
  });

  it("rejects an out-of-area delivery pin, but permits an in-range pin", () => {
    expect(() => assertDeliveryRadius(shop, { latitude: 31.49, longitude: 72.963 })).not.toThrow();
    expect(() => assertDeliveryRadius(shop, { latitude: 31.52, longitude: 72.963 })).toThrow(
      expect.objectContaining({ code: "OUT_OF_DELIVERY_AREA", statusCode: 400 }),
    );
  });

  it("normalizes both local and international Pakistani mobile numbers", () => {
    expect(normalizePakistaniMobile("0300-1234567")).toBe("+923001234567");
    expect(normalizePakistaniMobile("+92 300 1234567")).toBe("+923001234567");
    expect(normalizePakistaniMobile("04212345678")).toBeNull();
    expect(() => deliveryRecipient({ isForSomeoneElse: true, recipientName: "Asma", recipientPhone: "123" })).toThrow();
    expect(deliveryRecipient({ isForSomeoneElse: true, recipientName: " Asma ", recipientPhone: "03001234567" })).toEqual({
      isForSomeoneElse: true, recipientName: "Asma", recipientPhone: "+923001234567",
    });
  });
});
