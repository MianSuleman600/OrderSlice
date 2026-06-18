-- Migration: add customer-facing ModifierGroup + Modifier tables
-- These power pizza/burger customization (size, crust, toppings, sauce, etc.)

CREATE TABLE "ModifierGroup" (
  "id"          TEXT          NOT NULL PRIMARY KEY DEFAULT gen_random_uuid(),
  "shopId"      TEXT          NOT NULL REFERENCES "Shop"("id") ON DELETE CASCADE,
  "menuItemId"  TEXT          NOT NULL REFERENCES "MenuItem"("id") ON DELETE CASCADE,
  "name"        TEXT          NOT NULL,
  "description" TEXT,
  "isRequired"  BOOLEAN       NOT NULL DEFAULT false,
  "minSelect"   INTEGER       NOT NULL DEFAULT 0,
  "maxSelect"   INTEGER       NOT NULL DEFAULT 1,
  "sortOrder"   INTEGER       NOT NULL DEFAULT 0,
  "isActive"    BOOLEAN       NOT NULL DEFAULT true,
  "createdAt"   TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  "updatedAt"   TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

CREATE TABLE "Modifier" (
  "id"              TEXT            NOT NULL PRIMARY KEY DEFAULT gen_random_uuid(),
  "shopId"          TEXT            NOT NULL REFERENCES "Shop"("id") ON DELETE CASCADE,
  "groupId"         TEXT            NOT NULL REFERENCES "ModifierGroup"("id") ON DELETE CASCADE,
  "name"            TEXT            NOT NULL,
  "priceAdjustment" DECIMAL(12, 2)  NOT NULL DEFAULT 0,
  "isDefault"       BOOLEAN         NOT NULL DEFAULT false,
  "isAvailable"     BOOLEAN         NOT NULL DEFAULT true,
  "sortOrder"       INTEGER         NOT NULL DEFAULT 0,
  "createdAt"       TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
  "updatedAt"       TIMESTAMPTZ     NOT NULL DEFAULT NOW()
);

CREATE INDEX "ModifierGroup_menuItemId_idx" ON "ModifierGroup"("menuItemId");
CREATE INDEX "ModifierGroup_shopId_idx"     ON "ModifierGroup"("shopId");
CREATE INDEX "Modifier_groupId_idx"         ON "Modifier"("groupId");
CREATE INDEX "Modifier_shopId_idx"          ON "Modifier"("shopId");
