import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';

const worker = await readFile(new URL('../public/service-worker.js', import.meta.url), 'utf8');

function createWorker() {
  const entries = [];
  const context = vm.createContext({
    URL, Response,
    fetch: async () => { throw new TypeError('Response lost'); },
    importScripts() {},
    self: {
      ORDER_SLICE_PWA: {},
      addEventListener() {},
    },
    saveEntry: async (entry) => entries.push(entry),
  });
  vm.runInContext(`${worker}\naddToQueue = saveEntry; notifyClientsQueued = async () => {};`, context);
  return { entries, submit: (body) => context.placeOrderWithQueue({ clone() {}, json: async () => body }) };
}

test('a lost response queues the original checkout identity and idempotency key', async () => {
  const { entries, submit } = createWorker();
  const checkout = { checkoutUserId: 'customer-account', idempotencyKey: 'original-key' };
  const response = await submit(checkout);

  assert.equal(response.status, 202);
  assert.equal(entries[0].id, checkout.idempotencyKey);
  assert.equal(entries[0].action.payload.idempotencyKey, checkout.idempotencyKey);
  assert.equal(entries[0].action.payload.checkoutUserId, checkout.checkoutUserId);
});

test('a request without an account or original idempotency key is not queued', async () => {
  const { entries, submit } = createWorker();
  assert.equal((await submit({ idempotencyKey: 'original-key' })).status, 503);
  assert.equal((await submit({ checkoutUserId: 'customer-account' })).status, 503);
  assert.equal(entries.length, 0);
});
