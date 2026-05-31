# Inventory Backend Implementation Guide

This dashboard frontend is now prepared for recipe-based inventory tracking.
Backend APIs should match the contracts below so no further frontend rewrites are needed.

## Environment Flags

- `NEXT_PUBLIC_API_URL` defaults to `http://localhost:4000/api/v1` and auto-appends `/api/v1` when only the backend origin is provided
- `NEXT_PUBLIC_USE_MOCK_MENU=false` to disable menu mock mode
- `NEXT_PUBLIC_USE_MOCK_INVENTORY=false` to disable inventory mock mode

## Required API Routes

All routes below are called by frontend services in:
- `src/features/menu/services/itemService.ts`
- `src/features/menu/services/categoryService.ts`
- `src/features/inventory/services/inventoryService.ts`

### Menu

- `GET /menu-items?shopId=&categoryId=`
- `GET /menu-items/:itemId`
- `POST /menu-items`
- `PATCH /menu-items/:itemId`
- `DELETE /menu-items/:itemId`
- `POST /upload/image`

### Categories

- `GET /categories?shopId=`
- `GET /categories/:categoryId`
- `POST /categories`
- `PATCH /categories/:categoryId`
- `DELETE /categories/:categoryId`
- `POST /upload/image`

### Inventory Core

- `GET /inventory/items?shopId=`
- `POST /inventory/items`
- `PATCH /inventory/items/:itemId`
- `POST /inventory/items/:itemId/adjust`
- `GET /inventory/movements?shopId=&itemId=`

### Recipes and Availability

- `GET /inventory/recipes?shopId=&menuItemId=`
- `POST /inventory/recipes/upsert`
- `POST /inventory/recipes/sync`
- `GET /inventory/menu-availability?shopId=&forceRefresh=`

`POST /inventory/recipes/sync` is used by the menu item form submit flow to replace all recipes for a menu item in one operation.

### Modifiers

- `GET /inventory/modifiers?shopId=`
- `POST /inventory/modifiers`

### Order Deduction

- `POST /inventory/deduct-order`

Payload must support idempotency and recipe-based deductions per line item.

## Frontend Surfaces Already Wired

- `/dashboard/inventory/recipes`:
  - bulk recipe editor (menu item + variant based)
  - ingredient management
  - modifier management
- `/dashboard/orders/[orderId]`:
  - `Deduct Inventory` action triggers inventory deduction flow
  - uses deterministic idempotency key generation per order payload

## Validation Source of Truth

Backend request validation should mirror these frontend schemas:
- `src/features/inventory/schemas/inventorySchemas.ts`
- `src/features/menu/schemas/itemSchemas.ts`

Important payloads:
- `recipeSchema`
- `menuItemRecipeSyncSchema`
- `orderInventoryDeductionSchema`

## Security Checklist

- Enforce auth on all routes.
- Enforce shop-level data isolation (tenant by `shopId`).
- Validate all request bodies with Zod or equivalent.
- Use transactions for order creation + stock deduction.
- Use idempotency keys for deductions to prevent double-consumption.
- Log all stock movements to immutable audit trail.

## Database Notes

Recommended tables and flow are in the product plan:
- `inventory_items`
- `recipes`
- `recipe_ingredients`
- `inventory_modifiers`
- `orders`
- `order_items`
- `inventory_movements`
- `menu_availability`

Use atomic stock deduction function and row locks to prevent race conditions.
