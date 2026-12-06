import { describe, expect, it } from "vitest";
import { placeOrderSchema } from "../../customer/orders/orders.schema.js";

describe("customer delivery checkout", () => {
  it("rejects a delivery without an address before it can skip the geofence", () => {
    const result = placeOrderSchema.safeParse({ orderType: "delivery", paymentType: "cash" });

    expect(result.error?.issues).toEqual(
      expect.arrayContaining([expect.objectContaining({ path: ["addressId"] })]),
    );
  });

  it("accepts a delivery with an address and permits takeaway without one", () => {
    expect(placeOrderSchema.safeParse({
      orderType: "delivery",
      addressId: "1d032189-20f7-43f8-9130-e18d5431620b",
    }).success).toBe(true);
    expect(placeOrderSchema.safeParse({ orderType: "takeaway" }).success).toBe(true);
  });
});
