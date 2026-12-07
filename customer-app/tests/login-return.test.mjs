import assert from 'node:assert/strict';
import test from 'node:test';
import { loginReturnPath } from '../lib/loginReturnPath.ts';

test('login returns to an internal deep link or falls back to the shop home', () => {
  const origin = 'https://shop.example';
  assert.equal(loginReturnPath('/cart?step=2#address', origin), '/cart?step=2#address');
  for (const path of [null, 'https://other.example', '//other.example', '/..//other.example']) {
    assert.equal(loginReturnPath(path, origin), '/');
  }
});
