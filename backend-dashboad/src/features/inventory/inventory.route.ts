// src/features/inventory/inventory.route.ts
import { Router } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { rateLimiter }   from "../../middleware/rateLimiter.js";
import {
  createItem,
  createModifier,
  createMovement,
  deductOrderInventory,
  getItemById,
  getItems,
  getMenuAvailability,
  getModifiers,
  getMovements,
  getRecipes,
  getStats,
  getForecast,
  syncRecipes,
  updateItem,
  upsertRecipe,
} from "./inventory.controller.js";

const router = Router();

/**
 * All inventory routes require:
 *   1. A valid JWT   (authenticate → sets req.user)
 *   2. An active shop bound to the authenticated owner (requireShop → sets req.shopId)
 *
 * This means the entire inventory system is operator-only.
 * Customer-facing routes live in a separate router.
 */
// ─── Items ────────────────────────────────────────────────────────────────────

router.get("/", asyncHandler(getItems));
router.get("/items", asyncHandler(getItems));

/**
 * ⚠ ORDER MATTERS: /stats MUST be declared before /:itemId.
 * Express evaluates routes top-to-bottom; without this order,
 * GET /stats would match /:itemId with itemId = "stats" and return a 404.
 */
router.get("/stats", asyncHandler(getStats));
router.get("/forecast", asyncHandler(getForecast));

router.get("/items/:itemId", asyncHandler(getItemById));

router.post(
  "/",
  /**
   * 60 item creations per minute per shop.
   * A typical pizza shop has <300 ingredients; bulk imports should use a
   * dedicated import endpoint, not the single-create route.
   */
  rateLimiter({ windowMs: 60_000, max: 60, keyBy: "shopId", message: "Too many item creations" }),
  asyncHandler(createItem),
);
router.post(
  "/items",
  rateLimiter({ windowMs: 60_000, max: 60, keyBy: "shopId", message: "Too many item creations" }),
  asyncHandler(createItem),
);

router.patch(
  "/:itemId",
  rateLimiter({ windowMs: 60_000, max: 120, keyBy: "shopId", message: "Too many item updates" }),
  asyncHandler(updateItem),
);
router.patch(
  "/items/:itemId",
  rateLimiter({ windowMs: 60_000, max: 120, keyBy: "shopId", message: "Too many item updates" }),
  asyncHandler(updateItem),
);

// ─── Movements (stock adjustments) ───────────────────────────────────────────

router.get("/movements", asyncHandler(getMovements));
router.get("/movements/all", asyncHandler(getMovements));

/**
 * POST /:itemId/movements — manual stock adjustment for a single item.
 *
 * 30 adjustments per minute per shop.
 * High-frequency automated imports should use a bulk adjustment endpoint.
 */
router.post(
  "/:itemId/movements",
  rateLimiter({ windowMs: 60_000, max: 30, keyBy: "shopId", message: "Too many stock adjustments" }),
  asyncHandler(createMovement),
);
router.post(
  "/items/:itemId/adjust",
  rateLimiter({ windowMs: 60_000, max: 30, keyBy: "shopId", message: "Too many stock adjustments" }),
  asyncHandler(createMovement),
);

// ─── Recipes ─────────────────────────────────────────────────────────────────

router.get("/recipes", asyncHandler(getRecipes));
router.get("/recipes/all", asyncHandler(getRecipes));

/**
 * PUT /recipes — create or update a single recipe for one menu item / variant.
 */
router.put(
  "/recipes",
  rateLimiter({ windowMs: 60_000, max: 60, keyBy: "shopId", message: "Too many recipe saves" }),
  asyncHandler(upsertRecipe),
);
router.post(
  "/recipes/upsert",
  rateLimiter({ windowMs: 60_000, max: 60, keyBy: "shopId", message: "Too many recipe saves" }),
  asyncHandler(upsertRecipe),
);

/**
 * POST /recipes/sync — atomic replace of all recipes for a menu item.
 * More destructive than upsert; lower rate limit.
 */
router.post(
  "/recipes/sync",
  rateLimiter({ windowMs: 60_000, max: 30, keyBy: "shopId", message: "Too many recipe syncs" }),
  asyncHandler(syncRecipes),
);

// ─── Modifiers ────────────────────────────────────────────────────────────────

router.get("/modifiers", asyncHandler(getModifiers));
router.get("/modifiers/all", asyncHandler(getModifiers));

router.post(
  "/modifiers",
  rateLimiter({ windowMs: 60_000, max: 60, keyBy: "shopId", message: "Too many modifier creations" }),
  asyncHandler(createModifier),
);

// ─── Menu Availability ────────────────────────────────────────────────────────

router.get(
  "/menu-availability",
  asyncHandler(getMenuAvailability),
);

// ─── Manual order deduction (operator dashboard) ─────────────────────────────

router.post(
  "/deduct-order",
  /**
   * 30 manual deductions per minute per shop.
   * This endpoint is only used when the automatic deduction at "preparing"
   * failed — it is not a high-frequency path.
   */
  rateLimiter({ windowMs: 60_000, max: 30, keyBy: "shopId", message: "Too many deduction requests" }),
  asyncHandler(deductOrderInventory),
);

// Backward compatibility for legacy clients that still call /inventory/:itemId.
// Keep this last so it never captures static routes like /movements or /recipes.
router.get("/:itemId", asyncHandler(getItemById));

export default router;
