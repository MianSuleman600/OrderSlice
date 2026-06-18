// Utility function tests — no DB, no mocks needed except for time-sensitive tests.
// Tests: pricing calculations, time utils, unit conversion.

import { describe, it, expect, vi, afterEach } from "vitest";
import { calculateBaseSubtotal } from "../../utils/pricing.js";
import * as timeUtils from "../../utils/time.utils.js";
import { convertUnitQuantity, canConvertUnit } from "../../utils/unitConversion.js";
import { InventoryUnit } from "../../features/inventory/inventory.enums.js";

const U = InventoryUnit;

// ── Pricing ──────────────────────────────────────────────────────────────────

describe("calculateBaseSubtotal", () => {
  it("multiplies quantity by price and rounds to 2 dp", () => {
    expect(calculateBaseSubtotal(2, 250)).toBe(500);
    expect(calculateBaseSubtotal(3, 33.333)).toBe(100);
    expect(calculateBaseSubtotal(1, 149.999)).toBe(150);
  });

  it("handles zero quantity", () => {
    expect(calculateBaseSubtotal(0, 500)).toBe(0);
  });

  it("handles fractional quantities (e.g. 0.5 kg)", () => {
    expect(calculateBaseSubtotal(0.5, 200)).toBe(100);
  });
});

// ── Delivery fee logic ───────────────────────────────────────────────────────

function calcDeliveryFee(subtotal: number, fee: number, freeMin: number): number {
  if (freeMin > 0 && subtotal >= freeMin) return 0;
  return fee;
}

describe("delivery fee rules", () => {
  it("charges the fee when subtotal is below the free-delivery threshold", () => {
    expect(calcDeliveryFee(300, 50, 500)).toBe(50);
  });

  it("waives the fee when subtotal meets the threshold", () => {
    expect(calcDeliveryFee(500, 50, 500)).toBe(0);
    expect(calcDeliveryFee(700, 50, 500)).toBe(0);
  });

  it("always charges fee when freeDeliveryMin is 0 (disabled)", () => {
    expect(calcDeliveryFee(1000, 50, 0)).toBe(50);
  });
});

// ── Tax calculation ──────────────────────────────────────────────────────────

function calcTax(subtotal: number, taxRate: number): number {
  return Math.round(subtotal * taxRate * 100) / 100;
}

describe("tax calculation", () => {
  it("computes 16% GST correctly", () => {
    expect(calcTax(1000, 0.16)).toBe(160);
  });

  it("rounds to 2 decimal places", () => {
    expect(calcTax(333, 0.16)).toBe(53.28);
  });

  it("returns 0 when tax rate is 0", () => {
    expect(calcTax(500, 0)).toBe(0);
  });
});

// ── isShopOpenNow ─────────────────────────────────────────────────────────────
// Note: isShopOpenNow calls getCurrentMinutesInTimezone internally which uses
// Intl.DateTimeFormat. ESM prevents mocking internal calls within the same module,
// so we test the core window logic via a pure helper that mirrors the implementation,
// and separately test the null/undefined fast-paths directly.

// Pure replica of the window arithmetic inside isShopOpenNow — no time I/O.
function isInWindow(current: number, open: number, close: number): boolean {
  if (open === close) return true;                       // 24-hour shop
  if (open < close)  return current >= open && current < close;
  return current >= open || current < close;             // overnight window
}

describe("isShopOpenNow — null/undefined fast paths", () => {
  it("returns true when opening/closing are not set", () => {
    expect(timeUtils.isShopOpenNow(null, null)).toBe(true);
    expect(timeUtils.isShopOpenNow(undefined, undefined)).toBe(true);
    expect(timeUtils.isShopOpenNow(null, undefined)).toBe(true);
  });
});

describe("shop window arithmetic (mirrors isShopOpenNow logic)", () => {
  it("24-hour shop: always open", () => {
    expect(isInWindow(0,    660, 660)).toBe(true);
    expect(isInWindow(780,  660, 660)).toBe(true);
    expect(isInWindow(1439, 660, 660)).toBe(true);
  });

  it("normal window: inside", () => {
    // 11:00 (660) → 23:00 (1380)
    expect(isInWindow(780,  660, 1380)).toBe(true);   // 13:00 ✓
    expect(isInWindow(660,  660, 1380)).toBe(true);   // exactly at open ✓
    expect(isInWindow(1379, 660, 1380)).toBe(true);   // 1 minute before close ✓
  });

  it("normal window: outside", () => {
    expect(isInWindow(600,  660, 1380)).toBe(false);  // 10:00 — before opening
    expect(isInWindow(1380, 660, 1380)).toBe(false);  // exactly at close
    expect(isInWindow(1440, 660, 1380)).toBe(false);  // past close (would wrap)
  });

  it("overnight window (20:00–03:00): inside — after opening", () => {
    expect(isInWindow(1320, 1200, 180)).toBe(true);   // 22:00 ✓
    expect(isInWindow(1200, 1200, 180)).toBe(true);   // exactly at open ✓
  });

  it("overnight window (20:00–03:00): inside — before closing", () => {
    expect(isInWindow(60, 1200, 180)).toBe(true);     // 01:00 ✓
    expect(isInWindow(0,  1200, 180)).toBe(true);     // midnight ✓
  });

  it("overnight window (20:00–03:00): gap between close and open", () => {
    expect(isInWindow(240,  1200, 180)).toBe(false);  // 04:00 — in the gap
    expect(isInWindow(600,  1200, 180)).toBe(false);  // 10:00 — in the gap
    expect(isInWindow(1199, 1200, 180)).toBe(false);  // 1 min before opening
  });
});

// ── Unit conversion ──────────────────────────────────────────────────────────

describe("canConvertUnit", () => {
  it("allows conversions within the same group", () => {
    expect(canConvertUnit(U.kg, U.g)).toBe(true);
    expect(canConvertUnit(U.l, U.ml)).toBe(true);
    expect(canConvertUnit(U.pcs, U.dozen)).toBe(true);
  });

  it("disallows conversions across groups", () => {
    expect(canConvertUnit(U.kg, U.l)).toBe(false);
    expect(canConvertUnit(U.ml, U.g)).toBe(false);
  });

  it("allows same-unit conversion (trivial)", () => {
    expect(canConvertUnit(U.kg, U.kg)).toBe(true);
    expect(canConvertUnit(U.ml, U.ml)).toBe(true);
  });

  it("disallows cross-conversion for discrete packaging units", () => {
    expect(canConvertUnit(U.box, U.bag)).toBe(false);
    expect(canConvertUnit(U.bottle, U.can)).toBe(false);
  });
});

describe("convertUnitQuantity", () => {
  it("converts kg to g", () => {
    expect(convertUnitQuantity(1, U.kg, U.g)).toBe(1000);
    expect(convertUnitQuantity(0.5, U.kg, U.g)).toBe(500);
  });

  it("converts g to kg", () => {
    expect(convertUnitQuantity(500, U.g, U.kg)).toBe(0.5);
  });

  it("converts l to ml", () => {
    expect(convertUnitQuantity(1.5, U.l, U.ml)).toBe(1500);
  });

  it("converts dozen to pcs", () => {
    expect(convertUnitQuantity(2, U.dozen, U.pcs)).toBe(24);
  });

  it("returns quantity unchanged for same unit", () => {
    expect(convertUnitQuantity(42, U.kg, U.kg)).toBe(42);
  });

  it("throws when units are incompatible", () => {
    expect(() => convertUnitQuantity(1, U.kg, U.l)).toThrow();
    expect(() => convertUnitQuantity(1, U.box, U.bag)).toThrow();
  });
});
