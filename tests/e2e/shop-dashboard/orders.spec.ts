/**
 * Shop Dashboard — Orders Management
 * Covers: table view, status badges, filter pills, search, status update, empty states, board toggle
 */

import { test, expect } from '@playwright/test';
import { mockOwnerAuth, mockOrdersApi, ORDERS } from '../../helpers/mock-api';

const ORDERS_URL = '/dashboard/orders';

test.beforeEach(async ({ page }) => {
  await mockOwnerAuth(page);
  await mockOrdersApi(page);
});

test.describe('Orders — Page Layout', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(ORDERS_URL);
  });

  test('shows Orders label in header', async ({ page }) => {
    await expect(page.getByText('Orders').first()).toBeVisible();
  });

  test('shows search input', async ({ page }) => {
    await expect(page.getByPlaceholder(/search by order/i)).toBeVisible();
  });

  test('shows status filter pills', async ({ page }) => {
    await expect(page.getByRole('button', { name: 'New', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Confirmed', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Preparing', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Delivered', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Cancelled', exact: true })).toBeVisible();
  });

  test('shows order type filter pills', async ({ page }) => {
    await expect(page.getByRole('button', { name: 'Delivery' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Takeaway' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Dine In' })).toBeVisible();
  });

  test('shows Table and Board view toggle buttons', async ({ page }) => {
    await expect(page.getByRole('radio', { name: /table/i })).toBeVisible();
    await expect(page.getByRole('radio', { name: /board/i })).toBeVisible();
  });

  test('Table view is selected by default', async ({ page }) => {
    await expect(page.getByRole('radio', { name: /table/i })).toHaveAttribute('aria-checked', 'true');
  });
});

test.describe('Orders — Table Content', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(ORDERS_URL);
  });

  test('shows table column headers', async ({ page }) => {
    await expect(page.getByRole('columnheader', { name: /order id/i })).toBeVisible();
    await expect(page.getByRole('columnheader', { name: /customer/i })).toBeVisible();
    await expect(page.getByRole('columnheader', { name: /status/i })).toBeVisible();
  });

  test('shows short order IDs', async ({ page }) => {
    // ord-abc123 → last 6 chars → ABC123
    await expect(page.getByText('#ABC123', { exact: true })).toBeVisible();
    // ord-def456 → DEF456
    await expect(page.getByText('#DEF456', { exact: true })).toBeVisible();
  });

  test('shows customer names', async ({ page }) => {
    await expect(page.getByText('Ahmed Khan')).toBeVisible();
    await expect(page.getByText('Sara Ali').first()).toBeVisible();
  });

  test('shows order type mode badges', async ({ page }) => {
    await expect(page.getByText('Delivery').first()).toBeVisible();
    await expect(page.getByText('Takeaway').first()).toBeVisible();
  });

  test('shows status badges for each order', async ({ page }) => {
    await expect(page.getByText('New').first()).toBeVisible();
    await expect(page.getByText('Preparing').first()).toBeVisible();
  });

  test('shows Process action button for each order', async ({ page }) => {
    const processBtns = page.getByRole('button', { name: /process/i });
    await expect(processBtns.first()).toBeVisible();
  });
});

test.describe('Orders — Filtering', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(ORDERS_URL);
  });

  test('clicking New filter shows only new orders', async ({ page }) => {
    await page.getByRole('button', { name: 'New', exact: true }).click();
    // Ahmed Khan is 'new', Sara Ali is 'preparing' — Sara should disappear
    await expect(page.getByText('Ahmed Khan')).toBeVisible();
    await expect(page.getByText('Sara Ali').first()).not.toBeVisible();
  });

  test('clicking Preparing filter shows only preparing orders', async ({ page }) => {
    await page.getByRole('button', { name: 'Preparing' }).click();
    await expect(page.getByText('Sara Ali').first()).toBeVisible();
    await expect(page.getByText('Ahmed Khan')).not.toBeVisible();
  });

  test('shows Clear all button when filter is active', async ({ page }) => {
    await page.getByRole('button', { name: 'New', exact: true }).click();
    await expect(page.getByRole('button', { name: /clear all/i })).toBeVisible();
  });

  test('Clear all removes filters and shows all orders', async ({ page }) => {
    await page.getByRole('button', { name: 'New', exact: true }).click();
    await page.getByRole('button', { name: /clear all/i }).click();
    await expect(page.getByText('Ahmed Khan')).toBeVisible();
    await expect(page.getByText('Sara Ali').first()).toBeVisible();
  });

  test('clicking Delivery type filter shows only delivery orders', async ({ page }) => {
    await page.getByRole('button', { name: 'Delivery' }).click();
    await expect(page.getByText('Ahmed Khan')).toBeVisible();
    await expect(page.getByText('Sara Ali').first()).not.toBeVisible();
  });

  test('search by customer name filters orders', async ({ page }) => {
    await page.getByPlaceholder(/search by order/i).fill('Ahmed');
    await expect(page.getByText('Ahmed Khan')).toBeVisible();
    await expect(page.getByText('Sara Ali').first()).not.toBeVisible();
  });

  test('search shows no match state when nothing found', async ({ page }) => {
    await page.getByPlaceholder(/search by order/i).fill('NonExistentPerson');
    await expect(page.getByText(/no orders match your filters/i)).toBeVisible();
  });
});

test.describe('Orders — Empty State', () => {
  test('shows empty state when no orders exist', async ({ page }) => {
    await page.route(/\/api\/v1\/orders/, (route) =>
      route.fulfill({
        status: 200, contentType: 'application/json',
        body: JSON.stringify({ data: { orders: [] } }),
      }),
    );
    await page.goto(ORDERS_URL);
    await expect(page.getByText(/no orders yet/i)).toBeVisible();
  });
});

test.describe('Orders — Board View', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(ORDERS_URL);
  });

  test('switches to board view when Board is clicked', async ({ page }) => {
    await page.getByRole('radio', { name: /board/i }).click();
    await expect(page.getByRole('radio', { name: /board/i })).toHaveAttribute('aria-checked', 'true');
  });

  test('Board view shows order cards with customer name', async ({ page }) => {
    await page.getByRole('radio', { name: /board/i }).click();
    await expect(page.getByText('Ahmed Khan')).toBeVisible();
  });
});

test.describe('Orders — Status Update', () => {
  test('Process dropdown shows Confirm Order option for new orders', async ({ page }) => {
    await page.route(/\/api\/v1\/orders\/ord-abc123/, (route) => {
      if (route.request().method() === 'PATCH') {
        return route.fulfill({
          status: 200, contentType: 'application/json',
          body: JSON.stringify({ data: { ...ORDERS[0], status: 'accepted' } }),
        });
      }
      return route.continue();
    });
    await page.goto(ORDERS_URL);

    // Click Process button on the first order (Ahmed Khan = 'new')
    const ahmedRow = page.locator('tr').filter({ hasText: 'Ahmed Khan' });
    await ahmedRow.getByRole('button', { name: /process/i }).click();
    await expect(page.getByRole('menuitem', { name: /confirm order/i })).toBeVisible();
  });

  test('Process dropdown shows Mark Ready option for preparing orders', async ({ page }) => {
    await page.goto(ORDERS_URL);
    const saraRow = page.locator('tr').filter({ hasText: 'Sara Ali' });
    await saraRow.getByRole('button', { name: /process/i }).click();
    await expect(page.getByRole('menuitem', { name: /mark ready/i })).toBeVisible();
  });
});
