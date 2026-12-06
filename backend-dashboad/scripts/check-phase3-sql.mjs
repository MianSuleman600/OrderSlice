// Set DELIVERY_TEST_PGLITE to a local PGlite module entry point.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const entry = process.env.DELIVERY_TEST_PGLITE;
if (!entry) throw new Error('Set DELIVERY_TEST_PGLITE to a local PGlite module entry point');
const { PGlite } = await import(pathToFileURL(entry).href);
const db = new PGlite();
try {
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated;
    CREATE TABLE "User" (id text PRIMARY KEY);
    CREATE TABLE "Order" (id text PRIMARY KEY, "paymentType" text, "orderType" text, status text);
    INSERT INTO "Order" VALUES ('legacy', 'cash', 'delivery', 'new');
  `);
  const migration = new URL('../prisma/migrations/20261205201000_guest_checkout_cod_guard/migration.sql', import.meta.url);
  await db.exec(await readFile(migration, 'utf8'));
  const { rows } = await db.query('SELECT "checkoutPhone", "needsShopConfirmation" FROM "Order" WHERE id = $1', ['legacy']);
  assert.deepEqual(rows, [{ checkoutPhone: null, needsShopConfirmation: false }]);
  const roleCheck = await db.query(`SELECT relrowsecurity, has_table_privilege('anon', '"GuestCustomerSession"', 'select') AS public_read FROM pg_class WHERE relname = 'GuestCustomerSession'`);
  assert.deepEqual(roleCheck.rows, [{ relrowsecurity: true, public_read: false }]);
  const place = (id, payment = 'cash') => db.query('INSERT INTO "Order" (id, "paymentType", "orderType", status, "checkoutPhone") VALUES ($1, $2, \'delivery\', \'new\', $3)', [id, payment, '+923001234567']);
  await place('first');
  await assert.rejects(place('duplicate'), { code: '23505', constraint: 'Order_active_cod_phone_key' });
  await place('prepaid', 'jazzcash');
  await db.exec(`UPDATE "Order" SET status = 'cancelled' WHERE id = 'first'`);
  await place('next');
  console.info('Postgres passed: additive guest migration, RLS and active COD uniqueness.');
} finally {
  await db.close();
}
