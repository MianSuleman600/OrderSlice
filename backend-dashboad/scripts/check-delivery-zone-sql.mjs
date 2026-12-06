// Run after npm run build. Set DELIVERY_TEST_PGLITE to a local PGlite module entry point.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { shopsByDistance } from '../dist/src/customer/shops/shops.distance.js';

const entry = process.env.DELIVERY_TEST_PGLITE;
if (!entry) throw new Error('Set DELIVERY_TEST_PGLITE to a local PGlite module entry point');
const { PGlite } = await import(pathToFileURL(entry).href);
const db = new PGlite();

try {
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated;
    CREATE TABLE "Shop" (id text primary key, status text, "deletedAt" timestamp, "isAcceptingOrders" boolean);
    CREATE TABLE "ShopProfile" ("shopId" text, "shopName" text, description text, city text, "cuisineType" text);
    CREATE TABLE "ShopSettings" ("shopId" text, latitude float8, longitude float8, "serviceRadiusKm" float8, timezone text, "openingMinutes" int, "closingMinutes" int);
    CREATE TABLE "CustomerAddress" (id text);
    CREATE TABLE "Order" (id text);
    INSERT INTO "CustomerAddress" VALUES ('old-address');
    INSERT INTO "Order" VALUES ('old-order');
  `);
  await db.exec(await readFile(new URL('../prisma/migrations/20261205193000_customer_delivery_zones/migration.sql', import.meta.url), 'utf8'));
  const old = await db.query('SELECT a."isForSomeoneElse", o."deliveryAddressText" FROM "CustomerAddress" a CROSS JOIN "Order" o');
  assert.deepEqual(old.rows, [{ isForSomeoneElse: false, deliveryAddressText: null }]);
  const perms = await db.query(`SELECT relrowsecurity, has_table_privilege('anon', '"DeliveryZone"', 'select') AS anon_granted FROM pg_class WHERE relname = 'DeliveryZone'`);
  assert.deepEqual(perms.rows, [{ relrowsecurity: true, anon_granted: false }]);

  await db.exec(`
    INSERT INTO "Shop" VALUES ('close-closed','active',null,false), ('further-open','active',null,true), ('out','active',null,true), ('deleted','active',now(),true), ('across-date-line','active',null,true);
    INSERT INTO "ShopSettings" VALUES
      ('close-closed',31.458,72.964,8,'Asia/Karachi',null,null),
      ('further-open',31.458,72.985,8,'Asia/Karachi',null,null),
      ('out',31.458,73.01,2,'Asia/Karachi',null,null),
      ('deleted',31.458,72.963,8,'Asia/Karachi',null,null),
      ('across-date-line',0,-179.99,8,'Asia/Karachi',null,null);
    INSERT INTO "ShopProfile" SELECT id, id, null, null, 'Pizza' FROM "Shop";
  `);
  const find = async (args = {}) => {
    const query = shopsByDistance({ lat: 31.458, lng: 72.963, limit: 20, offset: 0, ...args });
    const { rows } = await db.query(query.text, query.values);
    return rows[0];
  };
  const first = await find({ limit: 1 });
  assert.equal(first.total, 2);
  assert.equal(first.page[0].id, 'further-open');
  assert.equal(first.page[0].isOpenNow, true);
  assert.ok(first.page[0].distanceKm > 2 && first.page[0].distanceKm < 3);
  assert.equal((await find({ limit: 1, offset: 1 })).page[0].id, 'close-closed');
  assert.deepEqual(await find({ offset: 9 }), { total: 2, page: [] });
  assert.equal((await find({ search: 'FURTHER', cuisineType: 'pizza' })).total, 1);
  assert.equal((await find({ lat: 0, lng: 179.99 })).page[0].id, 'across-date-line');
  console.info('Postgres passed: additive migration, RLS, per-shop radius, open-first sort, paging, search and date-line wrap.');
} finally {
  await db.close();
}
