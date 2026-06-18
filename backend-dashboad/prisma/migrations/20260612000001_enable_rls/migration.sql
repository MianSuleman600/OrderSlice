-- ============================================================
-- Enable Row-Level Security on all application tables
-- ============================================================
--
-- STRATEGY: Prisma connects as postgres superuser which bypasses
-- RLS by default. This blocks direct anon/authenticated role
-- access (Supabase REST API, Studio) without affecting the app.
--
-- Tables that don't exist yet are silently skipped so this
-- migration is safe to replay on a fresh shadow database.
-- ============================================================

DO $$
DECLARE
  tbl TEXT;
  tables TEXT[] := ARRAY[
    'User', 'UserIdentity', 'Profile', 'AuthAuditLog',
    'Customer', 'CustomerAddress', 'SavedShop', 'DeviceToken',
    'Lead', 'Invite',
    'Shop', 'ShopProfile', 'ShopSettings', 'ShopTable',
    'Category', 'MenuItem', 'Variant', 'Banner', 'Deal', 'DealItem',
    'InventoryItem', 'InventoryMovement', 'InventoryModifier', 'Recipe', 'RecipeIngredient',
    'Cart', 'CartItem',
    'Order', 'GroupOrder', 'OrderItem', 'OrderComment', 'Review',
    'PaymentGatewayConfig', 'PaymentTransaction', 'PayoutRequest', 'PlatformPaymentSettings',
    'CustomerLoyaltyAccount', 'LoyaltyTransaction', 'Notification',
    'Plan', 'Subscription', 'PlanHistory',
    'AdminAlert', 'PlatformSettings', 'SupportTicket'
  ];
BEGIN
  FOREACH tbl IN ARRAY tables
  LOOP
    BEGIN
      EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', tbl);
    EXCEPTION
      WHEN undefined_table THEN NULL;
    END;
  END LOOP;
END $$;
