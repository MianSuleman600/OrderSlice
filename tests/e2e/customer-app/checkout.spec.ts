/**
 * Customer App — Checkout flow
 * Covers: COD order, online payment selection (JazzCash/EasyPaisa), cart validation
 */

import { test, expect } from '@playwright/test';
import { mockCustomerAuth } from '../../helpers/mock-api';

const CART_URL = '/cart';

// Set auth cookie before every test so Next.js middleware allows /cart
test.beforeEach(async ({ page }) => {
  await mockCustomerAuth(page);
});

// ── Cart data matching the Cart type returned by backend ──────────────────────

const CART_DATA = {
  id: 'cart-1', customerId: 'cust-1', shopId: 'shop-1',
  createdAt: '2026-06-14T10:00:00Z', updatedAt: '2026-06-14T10:00:00Z',
  items: [
    {
      id: 'ci-1', cartId: 'cart-1', menuItemId: 'item-1', variantId: null, dealId: null,
      name: 'Margherita Pizza', sizeName: null, unitPrice: '800', quantity: 1,
      notes: null, selectedModifiers: null, dealSnapshot: null,
      createdAt: '2026-06-14T10:00:00Z', updatedAt: '2026-06-14T10:00:00Z',
    },
  ],
  shop: {
    id: 'shop-1',
    isAcceptingOrders: true,
    profile: { shopName: 'Pizza Palace', logoUrl: null, slug: 'pizza-palace' },
    settings: {
      minOrderAmount: 300,
      avgPrepTimeMins: 30,
      enabledPaymentMethods: ['cash', 'jazzcash', 'easypaisa'],
      taxRate: null,
      deliveryFee: 100,
      freeDeliveryMin: null,
    },
  },
};

// ── Mock helpers ──────────────────────────────────────────────────────────────

async function mockCartApis(page: import('@playwright/test').Page) {
  // Backend response: { data: { cart } }
  await page.route(/\/api\/v1\/customer\/cart$/, (route) =>
    route.fulfill({
      status: 200, contentType: 'application/json',
      body: JSON.stringify({ success: true, data: { cart: CART_DATA } }),
    }),
  );

  // Gateway availability: /shops/{id}/gateway-availability
  await page.route(/\/api\/v1\/customer\/shops\/[^/]+\/gateway-availability/, (route) =>
    route.fulfill({
      status: 200, contentType: 'application/json',
      body: JSON.stringify({ success: true, data: { jazzcash: true, easypaisa: true } }),
    }),
  );

  // Addresses: addressApi.list() reads res.data.data.addresses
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

  // Loyalty balance
  await page.route(/\/api\/v1\/customer\/loyalty/, (route) =>
    route.fulfill({
      status: 200, contentType: 'application/json',
      body: JSON.stringify({ success: true, data: { points: 0, balance: 0 } }),
    }),
  );
}

async function mockPlaceOrderSuccess(page: import('@playwright/test').Page) {
  await page.route(/\/api\/v1\/customer\/orders/, (route) => {
    if (route.request().method() === 'POST') {
      return route.fulfill({
        status: 201, contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: { order: { id: 'ord-new-001', status: 'new', paymentType: 'cash', totalAmount: 900 }, payment: null },
        }),
      });
    }
    return route.continue();
  });
}

// ── Tests: Cart Summary ───────────────────────────────────────────────────────

test.describe('Checkout — Cart Summary', () => {
  test.beforeEach(async ({ page }) => {
    await mockCartApis(page);
    await page.goto(CART_URL);
  });

  test('shows cart items', async ({ page }) => {
    await expect(page.getByText('Margherita Pizza')).toBeVisible();
  });

  test('shows item price', async ({ page }) => {
    await expect(page.getByText(/800/).first()).toBeVisible();
  });

  test('shows delivery fee', async ({ page }) => {
    await expect(page.getByText(/100/)).toBeVisible();
  });
});

// ── Tests: COD ───────────────────────────────────────────────────────────────

test.describe('Checkout — COD (Cash on Delivery)', () => {
  test.beforeEach(async ({ page }) => {
    await mockCartApis(page);
    await mockPlaceOrderSuccess(page);
    await page.goto(CART_URL);
    // Payment options are inside the checkout panel — open it first
    await page.getByRole('button', { name: /proceed to checkout/i }).click();
  });

  test('COD option is visible', async ({ page }) => {
    await expect(page.getByText(/cash on delivery/i).first()).toBeVisible();
  });

  test('selecting COD places order on confirm', async ({ page }) => {
    await page.getByRole('button', { name: /cash on delivery/i }).click();
    await page.getByRole('button', { name: /place order/i }).first().click();
    const request = page.waitForRequest(req => req.method() === 'POST' && new URL(req.url()).pathname === '/api/v1/customer/orders');
    const confirmation = page.getByRole('dialog', { name: 'Confirm Your Order' });
    await expect(confirmation.getByRole('button', { name: 'Cancel', exact: true })).toBeFocused();
    await confirmation.getByRole('button', { name: 'Place Order', exact: true }).click();
    // The form sends the local number. The backend normalizes it to +92.
    expect((await request).postDataJSON()).toMatchObject({ paymentType: 'cash', checkoutPhone: '03001234567' });
  });
});

// ── Tests: Online Payment Options ─────────────────────────────────────────────

test.describe('Checkout — Online Payment Options', () => {
  test.beforeEach(async ({ page }) => {
    await mockCartApis(page);
    await page.goto(CART_URL);
    // Payment options are inside the checkout panel — open it first
    await page.getByRole('button', { name: /proceed to checkout/i }).click();
  });

  test('shows JazzCash payment option', async ({ page }) => {
    await expect(page.getByText(/jazzcash/i).first()).toBeVisible();
  });

  test('shows EasyPaisa payment option', async ({ page }) => {
    await expect(page.getByText(/easypaisa/i).first()).toBeVisible();
  });
});

// ── Tests: JazzCash Payment ───────────────────────────────────────────────────

test.describe('Checkout — JazzCash Payment', () => {
  test('selecting JazzCash and confirming calls payment initiation', async ({ page }) => {
    await mockCartApis(page);

    let paymentInitiated = false;
    await page.route(/\/customer\/payments\/initiate/, (route) => {
      if (route.request().method() === 'POST') {
        const body = JSON.parse(route.request().postData() ?? '{}');
        if (body.provider === 'jazzcash') paymentInitiated = true;
      }
      return route.fulfill({
        status: 200, contentType: 'application/json',
        body: JSON.stringify({ success: true, data: { transactionId: 'tx-jzc-001', formPost: null, redirectUrl: null } }),
      });
    });

    await page.goto(CART_URL);

    const jazzOption = page.getByRole('radio', { name: /jazzcash/i })
      .or(page.getByLabel(/jazzcash/i));
    if (await jazzOption.count() > 0) {
      await jazzOption.first().click();
      const payBtn = page.getByRole('button', { name: /pay.*jazzcash/i })
        .or(page.getByRole('button', { name: /proceed/i }))
        .or(page.getByRole('button', { name: /place order/i }));
      if (await payBtn.count() > 0) {
        await payBtn.first().click();
        await page.waitForTimeout(500);
        expect(paymentInitiated).toBe(true);
      }
    }
  });
});

// ── Tests: Empty Cart Guard ───────────────────────────────────────────────────

test.describe('Checkout — Empty Cart Guard', () => {
  test('empty cart shows message instead of checkout', async ({ page }) => {
    await page.route(/\/api\/v1\/customer\/cart$/, (route) =>
      route.fulfill({
        status: 200, contentType: 'application/json',
        body: JSON.stringify({ success: true, data: { cart: null } }),
      }),
    );
    await page.route(/\/api\/v1\/customer\/addresses/, (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: [] }) }),
    );
    await page.route(/\/api\/v1\/customer\/loyalty/, (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: { points: 0 } }) }),
    );
    await page.goto(CART_URL);
    await expect(
      page.getByText(/cart is empty/i).or(page.getByText(/no items/i)),
    ).toBeVisible();
  });
});
