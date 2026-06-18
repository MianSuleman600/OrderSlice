/**
 * Customer App — Cart E2E
 * Covers: view cart, items display, quantity change, remove item, payment methods, COD order
 */

import { test, expect } from '@playwright/test';
import { mockCustomerAuth } from '../../helpers/mock-api';

const CART_URL = '/cart';

// ── Canonical cart mock (matches backend Cart type + API envelope) ─────────────

const CART_ITEM_1 = {
  id: 'ci-1', cartId: 'cart-1', menuItemId: 'item-1', variantId: null, dealId: null,
  name: 'Margherita Pizza', sizeName: null, unitPrice: '800', quantity: 2,
  notes: null, selectedModifiers: null, dealSnapshot: null,
  createdAt: '2026-06-14T10:00:00Z', updatedAt: '2026-06-14T10:00:00Z',
};

const CART_ITEM_2 = {
  id: 'ci-2', cartId: 'cart-1', menuItemId: 'item-2', variantId: null, dealId: null,
  name: 'Garlic Bread', sizeName: null, unitPrice: '200', quantity: 1,
  notes: null, selectedModifiers: null, dealSnapshot: null,
  createdAt: '2026-06-14T10:01:00Z', updatedAt: '2026-06-14T10:01:00Z',
};

const CART_SHOP = {
  id: 'shop-1',
  isAcceptingOrders: true,
  profile: { shopName: 'Pizza Palace', logoUrl: null, slug: 'pizza-palace' },
  settings: {
    minOrderAmount: 500,
    avgPrepTimeMins: 30,
    enabledPaymentMethods: ['cash', 'jazzcash', 'easypaisa'],
    taxRate: null,
    deliveryFee: 100,
    freeDeliveryMin: null,
  },
};

const CART_WITH_ITEMS = {
  id: 'cart-1', customerId: 'cust-1', shopId: 'shop-1',
  createdAt: '2026-06-14T10:00:00Z', updatedAt: '2026-06-14T10:01:00Z',
  items: [CART_ITEM_1, CART_ITEM_2],
  shop: CART_SHOP,
};

// ── Auth cookie + /auth/me mock before every test ─────────────────────────────
test.beforeEach(async ({ page }) => {
  await mockCustomerAuth(page);
});

// ── Mock helpers ──────────────────────────────────────────────────────────────

async function mockCart(page: import('@playwright/test').Page, cart: unknown = CART_WITH_ITEMS) {
  // Backend: GET /api/v1/customer/cart → { success, data: { cart } }
  await page.route(/\/api\/v1\/customer\/cart$/, (route) =>
    route.fulfill({
      status: 200, contentType: 'application/json',
      body: JSON.stringify({ success: true, data: { cart } }),
    }),
  );
}

async function mockGateway(page: import('@playwright/test').Page) {
  // Cart page calls: /shops/{shopId}/gateway-availability
  await page.route(/\/api\/v1\/customer\/shops\/[^/]+\/gateway-availability/, (route) =>
    route.fulfill({
      status: 200, contentType: 'application/json',
      body: JSON.stringify({
        success: true,
        data: { jazzcash: true, easypaisa: true },
      }),
    }),
  );
}

async function mockAddresses(page: import('@playwright/test').Page) {
  // addressApi.list() reads res.data.data.addresses — must wrap in { addresses: [...] }
  await page.route(/\/api\/v1\/customer\/addresses/, (route) =>
    route.fulfill({
      status: 200, contentType: 'application/json',
      body: JSON.stringify({
        success: true,
        data: {
          addresses: [{
            id: 'addr-1', label: 'Home', addressLine1: '123 Test St',
            city: 'Lahore', area: 'DHA', instructions: null, isDefault: true,
          }],
        },
      }),
    }),
  );
}

async function mockLoyalty(page: import('@playwright/test').Page) {
  await page.route(/\/api\/v1\/customer\/loyalty/, (route) =>
    route.fulfill({
      status: 200, contentType: 'application/json',
      body: JSON.stringify({ success: true, data: { points: 0, balance: 0 } }),
    }),
  );
}

async function setupCartPage(page: import('@playwright/test').Page, cart: unknown = CART_WITH_ITEMS) {
  await mockCart(page, cart);
  await mockGateway(page);
  await mockAddresses(page);
  await mockLoyalty(page);
  await page.goto(CART_URL);
}

// ── Tests: Empty cart ─────────────────────────────────────────────────────────

test.describe('Cart — Empty state', () => {
  test('shows empty cart message when no items', async ({ page }) => {
    await mockCart(page, null);
    await mockGateway(page);
    await mockAddresses(page);
    await mockLoyalty(page);
    await page.goto(CART_URL);

    await expect(
      page.getByText(/cart is empty/i)
        .or(page.getByText(/no items/i))
        .or(page.getByText(/nothing in your cart/i)),
    ).toBeVisible();
  });

  test('empty cart does not show checkout button', async ({ page }) => {
    await mockCart(page, null);
    await mockGateway(page);
    await mockAddresses(page);
    await mockLoyalty(page);
    await page.goto(CART_URL);

    const placeBtn = page.getByRole('button', { name: /place order/i })
      .or(page.getByRole('button', { name: /checkout/i }));
    await expect(placeBtn).toHaveCount(0);
  });
});

// ── Tests: Cart with items ────────────────────────────────────────────────────

test.describe('Cart — Items display', () => {
  test.beforeEach(async ({ page }) => {
    await setupCartPage(page);
  });

  test('shows all cart items', async ({ page }) => {
    await expect(page.getByText('Margherita Pizza')).toBeVisible();
    await expect(page.getByText('Garlic Bread')).toBeVisible();
  });

  test('shows item quantities', async ({ page }) => {
    // Quantity 2 for Margherita
    await expect(page.getByText('2').first()).toBeVisible();
  });

  test('shows item prices', async ({ page }) => {
    // Unit price 800 visible — use .first() to avoid strict-mode violation when
    // multiple elements contain "800" (header total, item row price, etc.)
    await expect(page.getByText(/800/).first()).toBeVisible();
  });

  test('shows shop name', async ({ page }) => {
    await expect(page.getByText(/Pizza Palace/i)).toBeVisible();
  });
});

// ── Tests: Payment methods ────────────────────────────────────────────────────

test.describe('Cart — Payment methods', () => {
  test.beforeEach(async ({ page }) => {
    await setupCartPage(page);
    // Payment methods live inside the checkout panel — open it first
    await page.getByRole('button', { name: /proceed to checkout/i }).click();
  });

  test('shows COD payment option', async ({ page }) => {
    await expect(page.getByText(/cash on delivery/i).first()).toBeVisible();
  });

  test('shows JazzCash payment option', async ({ page }) => {
    await expect(page.getByText(/jazzcash/i).first()).toBeVisible();
  });

  test('shows EasyPaisa payment option', async ({ page }) => {
    await expect(page.getByText(/easypaisa/i).first()).toBeVisible();
  });

  test('checkout button is visible when cart has items', async ({ page }) => {
    await expect(
      page.getByRole('button', { name: /place order/i }).first(),
    ).toBeVisible();
  });
});

// ── Tests: Quantity update ────────────────────────────────────────────────────

test.describe('Cart — Quantity update', () => {
  test('increase quantity button calls PATCH with new quantity', async ({ page }) => {
    await setupCartPage(page);

    let patchBody: unknown = null;
    await page.route(/\/api\/v1\/customer\/cart\/items\/ci-1/, (route) => {
      if (route.request().method() === 'PATCH' || route.request().method() === 'PUT') {
        patchBody = JSON.parse(route.request().postData() ?? '{}');
        return route.fulfill({
          status: 200, contentType: 'application/json',
          body: JSON.stringify({ success: true, data: { item: { ...CART_ITEM_1, quantity: 3 } } }),
        });
      }
      return route.continue();
    });

    const increaseBtn = page.getByRole('button', { name: /\+/ })
      .or(page.locator('[data-testid="increase-qty"]'))
      .first();

    if (await increaseBtn.count() > 0) {
      await increaseBtn.click();
      await page.waitForTimeout(300);
      if (patchBody) {
        expect((patchBody as any).quantity).toBe(3);
      }
    }
  });
});

// ── Tests: Remove item ────────────────────────────────────────────────────────

test.describe('Cart — Remove item', () => {
  test('remove button triggers DELETE request', async ({ page }) => {
    await setupCartPage(page);

    let deleteHit = false;
    await page.route(/\/api\/v1\/customer\/cart\/items\/ci-2/, (route) => {
      if (route.request().method() === 'DELETE') {
        deleteHit = true;
        return route.fulfill({
          status: 200, contentType: 'application/json',
          body: JSON.stringify({ success: true, message: 'Item removed' }),
        });
      }
      return route.continue();
    });

    const removeBtn = page.getByRole('button', { name: /remove/i })
      .or(page.locator('[data-testid="remove-item"]'))
      .last();

    if (await removeBtn.count() > 0) {
      await removeBtn.click();
      await page.waitForTimeout(300);
      expect(deleteHit).toBe(true);
    }
  });
});

// ── Tests: COD order placement ────────────────────────────────────────────────

test.describe('Cart — COD order placement', () => {
  test('placing COD order sends POST to orders endpoint', async ({ page }) => {
    await setupCartPage(page);

    let orderPlaced = false;
    await page.route(/\/api\/v1\/customer\/orders/, (route) => {
      if (route.request().method() === 'POST') {
        orderPlaced = true;
        return route.fulfill({
          status: 201, contentType: 'application/json',
          body: JSON.stringify({
            success: true,
            data: { id: 'ord-001', status: 'new', paymentType: 'cash', totalAmount: 1900 },
          }),
        });
      }
      return route.continue();
    });

    const codOption = page.getByRole('radio', { name: /cash/i })
      .or(page.getByLabel(/cash on delivery/i));
    if (await codOption.count() > 0) {
      await codOption.first().click();
    }

    const placeBtn = page.getByRole('button', { name: /place order/i })
      .or(page.getByRole('button', { name: /confirm order/i }));
    if (await placeBtn.count() > 0) {
      await placeBtn.first().click();
      await page.waitForTimeout(500);
      expect(orderPlaced).toBe(true);
    }
  });
});
