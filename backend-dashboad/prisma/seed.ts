// prisma/seed.ts
import { PrismaClient } from "../generated/prisma/client.js";
import { createClient } from "@supabase/supabase-js";
import { PrismaPg } from "@prisma/adapter-pg";
import pg from "pg";

const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL!,
});
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

const SUPABASE_URL             = process.env.SUPABASE_URL!;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY!;

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  throw new Error(
    "Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in environment.\n" +
    "Make sure your .env file is present and loaded before running the seed.",
  );
}

const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const SEEDS = {
  admin: {
    email:    "admin@orderslice.com",
    password: "Admin@123!",
    fullName: "Super Admin",
  },
  owner: {
    email:    "owner@urbanpizza.com",
    password: "Owner@123!",
    fullName: "Urban Owner",
    shopName: "Urban Pizza",
    shopSlug: "urban-pizza",
  },
  customer: {
    email:    "customer@demo.com",
    password: "Customer@123!",
    fullName: "Ali Hassan",
    phone:    "+923001234567",
  },
  invite: {
    email:    "newowner@example.com",
    fullName: "New Owner",
    shopName: "New Shop",
    token:    "tok_demo_invite_123456",
  },
} as const;

async function upsertSupabaseUser(opts: {
  email:    string;
  password: string;
  role:     "admin" | "owner" | "customer";
  fullName: string;
  extra?:   Record<string, unknown>;
}): Promise<string> {
  const { data: existing } = await supabaseAdmin.auth.admin.listUsers();
  const found = existing?.users.find(u => u.email === opts.email);

  if (found) {
    console.log(`  [supabase] User already exists: ${opts.email} (${found.id})`);
    await supabaseAdmin.auth.admin.updateUserById(found.id, {
      user_metadata: {
        role:     opts.role,
        fullName: opts.fullName,
        ...opts.extra,
      },
    });
    return found.id;
  }

  const { data, error } = await supabaseAdmin.auth.admin.createUser({
    email:         opts.email,
    password:      opts.password,
    email_confirm: true,
    user_metadata: {
      role:     opts.role,
      fullName: opts.fullName,
      ...opts.extra,
    },
  });

  if (error || !data.user) {
    throw new Error(`Supabase createUser failed for ${opts.email}: ${error?.message}`);
  }

  console.log(`  [supabase] Created user: ${opts.email} (${data.user.id})`);
  return data.user.id;
}

async function seedAdmin() {
  console.log("\n── Seeding Admin ───────────────────────────────────────────");
  const uid = await upsertSupabaseUser({
    email:    SEEDS.admin.email,
    password: SEEDS.admin.password,
    role:     "admin",
    fullName: SEEDS.admin.fullName,
  });

  await prisma.user.upsert({
    where:  { id: uid },
    update: { role: "admin" },
    create: {
      id:       uid,
      email:    SEEDS.admin.email,
      role:     "admin",
      password: "supabase-managed",
      profile: {
        create: { fullName: SEEDS.admin.fullName },
      },
    },
  });
  console.log(`  [db] Admin upserted: ${SEEDS.admin.email}`);
}

async function seedOwner() {
  console.log("\n── Seeding Owner + Shop ────────────────────────────────────");
  const uid = await upsertSupabaseUser({
    email:    SEEDS.owner.email,
    password: SEEDS.owner.password,
    role:     "owner",
    fullName: SEEDS.owner.fullName,
    extra:    { shopName: SEEDS.owner.shopName },
  });

  const user = await prisma.user.upsert({
    where:  { id: uid },
    update: { role: "owner" },
    create: {
      id:       uid,
      email:    SEEDS.owner.email,
      role:     "owner",
      password: "supabase-managed",
      profile: {
        create: { fullName: SEEDS.owner.fullName },
      },
    },
    include: { profile: true },
  });

  const profileId = user.profile!.id;

  const shop = await prisma.shop.upsert({
    where:  { ownerId: profileId },
    update: { status: "active" },
    create: { ownerId: profileId, status: "active" },
  });

  await prisma.subscription.upsert({
    where:  { shopId: shop.id },
    update: { planTier: "yearly", status: "active" },
    create: { shopId: shop.id, planTier: "yearly", status: "active" },
  });

  await prisma.shopProfile.upsert({
    where:  { shopId: shop.id },
    update: { shopName: SEEDS.owner.shopName },
    create: {
      shopId:       shop.id,
      shopName:     SEEDS.owner.shopName,
      slug:         SEEDS.owner.shopSlug,
      city:         "Faisalabad",
      addressLine1: "Main Bazar Aminpur Bangla",
      description:  "Love at first bite! Fast Delivery in Faisalabad.",
      cuisineType:  "Fast Food",
      supportEmail: SEEDS.owner.email,
      supportPhone: "+923450101322",
    },
  });

  await prisma.shopSettings.upsert({
    where:  { shopId: shop.id },
    update: {},
    create: {
      shopId:          shop.id,
      timezone:        "Asia/Karachi",
      latitude:        31.4187,
      longitude:       73.0791,
      serviceRadiusKm: 15,
      minOrderAmount:  300,
      avgPrepTimeMins: 25,
      openingMinutes:  660,
      closingMinutes:  1380,
    },
  });

  await supabaseAdmin.auth.admin.updateUserById(uid, {
    user_metadata: {
      role:     "owner",
      fullName: SEEDS.owner.fullName,
      shopId:   shop.id,
      shopName: SEEDS.owner.shopName,
    },
  });

  console.log(`  [db] Shop upserted:   ${SEEDS.owner.shopName} (${shop.id})`);
  return { shopId: shop.id, profileId };
}

async function seedCustomer() {
  console.log("\n── Seeding Customer ────────────────────────────────────────");
  const uid = await upsertSupabaseUser({
    email:    SEEDS.customer.email,
    password: SEEDS.customer.password,
    role:     "customer",
    fullName: SEEDS.customer.fullName,
  });

  await prisma.$transaction(async (tx) => {
    const user = await tx.user.upsert({
      where:  { id: uid },
      update: { role: "customer" },
      create: {
        id:       uid,
        email:    SEEDS.customer.email,
        role:     "customer",
        password: "supabase-managed",
      },
      include: { profile: { include: { customer: true } } },
    });

    if (!user.profile) {
      await tx.profile.create({
        data: {
          userId:   uid,
          fullName: SEEDS.customer.fullName,
          phone:    SEEDS.customer.phone,
          customer: { create: { status: "active", verifiedAt: new Date() } },
        },
      });
    } else if (!user.profile.customer) {
      await tx.customer.create({
        data: { profileId: user.profile.id, status: "active", verifiedAt: new Date() },
      });
    } else {
      await tx.customer.update({
        where: { id: user.profile.customer.id },
        data:  { status: "active", verifiedAt: new Date() },
      });
    }
  });

  const profile = await prisma.profile.findUnique({
    where:   { userId: uid },
    include: { customer: { select: { id: true } } },
  });

  if (profile?.customer) {
    await supabaseAdmin.auth.admin.updateUserById(uid, {
      user_metadata: {
        role:       "customer",
        fullName:   SEEDS.customer.fullName,
        customerId: profile.customer.id,
      },
    });
  }
}

async function seedInvite() {
  const lead = await prisma.lead.upsert({
    where:  { email: SEEDS.invite.email },
    update: { status: "invited" },
    create: {
      name:     SEEDS.invite.fullName,
      shopName: SEEDS.invite.shopName,
      phone:    "+923009876543",
      email:    SEEDS.invite.email,
      status:   "invited",
    },
  });

  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1_000);
  await prisma.invite.upsert({
    where:  { token: SEEDS.invite.token },
    update: { used: false, expiresAt },
    create: {
      email:     SEEDS.invite.email,
      token:     SEEDS.invite.token,
      used:      false,
      expiresAt,
      leadId:    lead.id,
    },
  });
}

async function seedCategories(shopId: string) {
  console.log("\n── Seeding Categories ──────────────────────────────────────");
  const categories = [
    { name: "Deals", description: "Best value combos", sortOrder: 1 },
    { name: "Pizzas", description: "Urban Pizza special and regular flavours", sortOrder: 2 },
    { name: "Burgers & Sandwich", description: "Zinger and Patty Burgers", sortOrder: 3 },
    { name: "Pasta", description: "Delicious Pastas", sortOrder: 4 },
    { name: "Shawarma & Rolls", description: "Zinger and Pizza Shawarmas", sortOrder: 5 },
    { name: "Wings", description: "Crispy and oven-baked wings", sortOrder: 6 },
    { name: "Fries", description: "Plane, Mayo, and Loaded Fries", sortOrder: 7 },
    { name: "Drink", description: "Refreshing beverages", sortOrder: 8 },
  ];

  const results: Record<string, string> = {};
  for (const cat of categories) {
    const record = await prisma.category.upsert({
      where:  { shopId_name: { shopId, name: cat.name } },
      update: { description: cat.description, sortOrder: cat.sortOrder },
      create: { shopId, ...cat, isActive: true },
    });
    results[cat.name] = record.id;
  }
  return results;
}

async function seedInventory(shopId: string) {
  console.log("\n── Seeding Inventory ───────────────────────────────────────");
  const items = [
    { name: "Pizza Dough Flour", sku: "ING-FLR-001", category: "dough_flour", unit: "kg", currentStock: 100, costPerUnit: 150 },
    { name: "Mozzarella Cheese", sku: "ING-CHE-001", category: "dairy", unit: "kg", currentStock: 50, costPerUnit: 1200 },
    { name: "Pizza Sauce", sku: "ING-SAU-001", category: "sauce_condiment", unit: "l", currentStock: 20, costPerUnit: 400 },
    { name: "Chicken Tikka", sku: "ING-CHK-TIK", category: "protein", unit: "kg", currentStock: 30, costPerUnit: 800 },
    { name: "Chicken Fajita", sku: "ING-CHK-FAJ", category: "protein", unit: "kg", currentStock: 30, costPerUnit: 800 },
    { name: "Malai Boti", sku: "ING-CHK-MAL", category: "protein", unit: "kg", currentStock: 30, costPerUnit: 850 },
    { name: "Zinger Patty", sku: "ING-ZIN-PAT", category: "protein", unit: "pcs", currentStock: 100, costPerUnit: 150 },
    { name: "Burger Bun", sku: "ING-BUN-001", category: "bakery", unit: "pcs", currentStock: 100, costPerUnit: 30 },
    { name: "Fries", sku: "ING-FRI-001", category: "frozen", unit: "kg", currentStock: 50, costPerUnit: 300 },
    { name: "Wings", sku: "ING-WIN-001", category: "protein", unit: "pcs", currentStock: 200, costPerUnit: 40 },
    { name: "Pasta", sku: "ING-PAS-001", category: "dry_goods", unit: "kg", currentStock: 20, costPerUnit: 250 },
    { name: "Shawarma Bread", sku: "ING-SHA-BRD", category: "bakery", unit: "pcs", currentStock: 100, costPerUnit: 20 },
    { name: "Cola 500ml", sku: "BEV-COL-500", category: "beverage_soft", unit: "bottle", currentStock: 100, costPerUnit: 60 },
    { name: "Cola 1.5L", sku: "BEV-COL-1500", category: "beverage_soft", unit: "bottle", currentStock: 50, costPerUnit: 120 },
    { name: "Water 500ml", sku: "BEV-WAT-500", category: "beverage_water", unit: "bottle", currentStock: 100, costPerUnit: 30 },
  ] as const;

  const inventoryMap: Record<string, string> = {};
  for (const item of items) {
    const record = await prisma.inventoryItem.upsert({
      where:  { shopId_sku: { shopId, sku: item.sku } },
      update: { currentStock: item.currentStock },
      create: { shopId, isActive: true, reservedStock: 0, ...item },
    });
    inventoryMap[item.sku] = record.id;
  }
  return inventoryMap;
}

async function seedMenuItemsAndRecipes(shopId: string, categories: Record<string, string>, inventory: Record<string, string>) {
  console.log("\n── Seeding Menu Items & Recipes ────────────────────────────");

  // Helper to upsert a menu item and optionally variants
  async function upsertItem(catName: string, name: string, price: number, vars?: {size: string, p: number}[], badge?: "featured" | "bestseller" | "new") {
    let menuItem = await prisma.menuItem.findFirst({ where: { shopId, name } });
    if (!menuItem) {
      menuItem = await prisma.menuItem.create({
        data: {
          shopId,
          categoryId: categories[catName]!,
          name,
          sellingPrice: price,
          isActive: true,
          hasVariants: vars && vars.length > 0 ? true : false,
          itemBadge: badge,
          variants: vars ? { create: vars.map(v => ({ shopId, sizeName: v.size, sellingPrice: v.p, isAvailable: true })) } : undefined,
        },
        include: { variants: true }
      });
    } else if (vars && menuItem) {
      const existingVars = await prisma.variant.findMany({ where: { menuItemId: menuItem.id } });
      if (existingVars.length === 0) {
        for (const v of vars) {
          await prisma.variant.create({ data: { menuItemId: menuItem.id, shopId, sizeName: v.size, sellingPrice: v.p, isAvailable: true } });
        }
      }
    }
    const freshItem = await prisma.menuItem.findUnique({ where: { id: menuItem.id }, include: { variants: true } });
    return freshItem!;
  }

  async function createRecipe(menuItemId: string, variantId: string | null, ingredients: { sku: string, qty: number, unit: any }[]) {
    const existing = await prisma.recipe.findFirst({ where: { shopId, menuItemId, variantId } });
    if (existing) return;
    await prisma.recipe.create({
      data: {
        shopId,
        menuItemId,
        variantId,
        ingredients: {
          create: ingredients.map((ing) => ({
            shopId,
            inventoryItemId: inventory[ing.sku]!,
            quantity: ing.qty,
            unit: ing.unit,
          }))
        }
      }
    });
  }

  // 1. Pizzas
  const sizes = [{size: "S", p: 480}, {size: "M", p: 930}, {size: "L", p: 1299}, {size: "XL", p: 1799}];
  const specialPizza = await upsertItem("Pizzas", "Urban Special Pizza", 0, sizes, "bestseller");
  for (const v of specialPizza.variants) {
    const mult = v.sizeName === "S" ? 1 : v.sizeName === "M" ? 2 : v.sizeName === "L" ? 3 : 4;
    await createRecipe(specialPizza.id, v.id, [
      { sku: "ING-FLR-001", qty: 0.2 * mult, unit: "kg" },
      { sku: "ING-CHE-001", qty: 0.1 * mult, unit: "kg" },
      { sku: "ING-SAU-001", qty: 0.05 * mult, unit: "l" },
      { sku: "ING-CHK-TIK", qty: 0.1 * mult, unit: "kg" },
    ]);
  }

  const sizesReg = [{size: "S", p: 430}, {size: "M", p: 850}, {size: "L", p: 1199}, {size: "XL", p: 1699}];
  await upsertItem("Pizzas", "Chicken Tikka Pizza", 0, sizesReg);
  await upsertItem("Pizzas", "Chicken Fajita Pizza", 0, sizesReg);

  // 2. Burgers
  const zinger = await upsertItem("Burgers & Sandwich", "Zinger Burger", 340, undefined, "featured");
  await createRecipe(zinger.id, null, [
    { sku: "ING-BUN-001", qty: 1, unit: "pcs" },
    { sku: "ING-ZIN-PAT", qty: 1, unit: "pcs" },
  ]);

  const patty = await upsertItem("Burgers & Sandwich", "Patty Burger", 280);
  const mighty = await upsertItem("Burgers & Sandwich", "Mighty Burger", 650);

  // 3. Shawarma
  const zingerShawarma = await upsertItem("Shawarma & Rolls", "Zinger Shawarma", 299);
  await createRecipe(zingerShawarma.id, null, [
    { sku: "ING-SHA-BRD", qty: 1, unit: "pcs" },
    { sku: "ING-ZIN-PAT", qty: 1, unit: "pcs" },
  ]);

  // 4. Drinks
  const cola500 = await upsertItem("Drink", "Cola 500 Ml", 80);
  await createRecipe(cola500.id, null, [{ sku: "BEV-COL-500", qty: 1, unit: "bottle" }]);
  
  const cola15 = await upsertItem("Drink", "Cola 1.5 Ltr", 150);
  await createRecipe(cola15.id, null, [{ sku: "BEV-COL-1500", qty: 1, unit: "bottle" }]);

  // 5. Fries & Wings
  await upsertItem("Fries", "Plane Fries", 0, [{size: "H", p: 170}, {size: "F", p: 300}]);
  const wings = await upsertItem("Wings", "Crispy Wings 5pcs", 250);
  await createRecipe(wings.id, null, [{ sku: "ING-WIN-001", qty: 5, unit: "pcs" }]);

  // 6. Deals
  const deal1 = await upsertItem("Deals", "Deal 1", 550, undefined, "featured"); // 1 Zinger Burger, Reg Fries, 1 Reg Drink
  await createRecipe(deal1.id, null, [
    { sku: "ING-BUN-001", qty: 1, unit: "pcs" },
    { sku: "ING-ZIN-PAT", qty: 1, unit: "pcs" },
    { sku: "ING-FRI-001", qty: 0.15, unit: "kg" },
    { sku: "BEV-COL-500", qty: 1, unit: "bottle" },
  ]);

  const deal2 = await upsertItem("Deals", "Deal 2", 770); // 1 Small Pizza (Urban), 5 Wings, 1 Reg Drink
  await createRecipe(deal2.id, null, [
    { sku: "ING-FLR-001", qty: 0.2, unit: "kg" },
    { sku: "ING-CHE-001", qty: 0.1, unit: "kg" },
    { sku: "ING-WIN-001", qty: 5, unit: "pcs" },
    { sku: "BEV-COL-500", qty: 1, unit: "bottle" },
  ]);
  
  await upsertItem("Deals", "Deal 3", 999);
  await upsertItem("Deals", "Deal 13", 4499);
}

async function main() {
  console.log("╔═════════════════════════════════════════════════════════╗");
  console.log("║              OrderSlice — Database Seed                 ║");
  console.log("╚═════════════════════════════════════════════════════════╝");

  await seedAdmin();
  const { shopId } = await seedOwner();
  await seedCustomer();
  await seedInvite();
  const categories = await seedCategories(shopId);
  const inventory = await seedInventory(shopId);
  await seedMenuItemsAndRecipes(shopId, categories, inventory);

  console.log("\n╔═════════════════════════════════════════════════════════╗");
  console.log("║                   SEED CREDENTIALS                     ║");
  console.log("╠═════════════════════════════════════════════════════════╣");
  console.log("║  ADMIN                                                  ║");
  console.log(`║    Email    : ${SEEDS.admin.email.padEnd(41)}║`);
  console.log(`║    Password : ${SEEDS.admin.password.padEnd(41)}║`);
  console.log("╠═════════════════════════════════════════════════════════╣");
  console.log("║  OWNER (Urban Pizza)                                    ║");
  console.log(`║    Email    : ${SEEDS.owner.email.padEnd(41)}║`);
  console.log(`║    Password : ${SEEDS.owner.password.padEnd(41)}║`);
  console.log("╠═════════════════════════════════════════════════════════╣");
  console.log("║  CUSTOMER                                               ║");
  console.log(`║    Email    : ${SEEDS.customer.email.padEnd(41)}║`);
  console.log(`║    Password : ${SEEDS.customer.password.padEnd(41)}║`);
  console.log("╚═════════════════════════════════════════════════════════╝");
  console.log("\n✅  Seed complete.\n");
}

main()
  .catch((err) => {
    console.error("\n❌  Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });