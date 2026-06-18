/**
 * Shop Dashboard — Transactions tab
 * Covers: provider filter (All / JazzCash / EasyPaisa), pagination, status badges
 */

import { test, expect } from '@playwright/test';
import { mockOwnerApis, mockOwnerAuth, TRANSACTIONS } from '../../helpers/mock-api';

const PAYMENTS_URL = '/dashboard/payments';

// Auth applied before every test in this file
test.beforeEach(async ({ page }) => {
  await mockOwnerAuth(page);
});

test.describe('Transactions Tab — Navigation', () => {
  test.beforeEach(async ({ page }) => {
    await mockOwnerApis(page);
    await page.goto(PAYMENTS_URL);
    await page.getByRole('tab', { name: /online transactions/i }).click();
  });

  test('switches to transactions tab on click', async ({ page }) => {
    await expect(page.getByRole('tab', { name: /online transactions/i }))
      .toHaveAttribute('aria-selected', 'true');
  });

  test('shows filter bar with All Online, JazzCash, EasyPaisa', async ({ page }) => {
    await expect(page.getByRole('button', { name: /all online/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /jazzcash/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /easypaisa/i })).toBeVisible();
  });

  test('All Online filter is selected by default', async ({ page }) => {
    const allBtn = page.getByRole('button', { name: /all online/i });
    await expect(allBtn).toHaveClass(/bg-foreground/);
  });
});

test.describe('Transactions Tab — Provider Filter', () => {
  test('JazzCash filter sends provider=jazzcash to API', async ({ page }) => {
    let capturedUrl = '';
    await page.route(/\/owner\/payments\/transactions/, (route) => {
      capturedUrl = route.request().url();
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: TRANSACTIONS.filter((t) => t.provider === 'jazzcash'),
          meta: { total: 2, limit: 15, offset: 0 },
        }),
      });
    });

    await page.goto(PAYMENTS_URL);
    await page.getByRole('tab', { name: /online transactions/i }).click();
    await page.getByRole('button', { name: /jazzcash/i }).click();

    await page.waitForTimeout(300);
    expect(capturedUrl).toContain('provider=jazzcash');
  });

  test('EasyPaisa filter sends provider=easypaisa to API', async ({ page }) => {
    let capturedUrl = '';
    await page.route(/\/owner\/payments\/transactions/, (route) => {
      capturedUrl = route.request().url();
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: TRANSACTIONS.filter((t) => t.provider === 'easypaisa'),
          meta: { total: 1, limit: 15, offset: 0 },
        }),
      });
    });

    await page.goto(PAYMENTS_URL);
    await page.getByRole('tab', { name: /online transactions/i }).click();
    await page.getByRole('button', { name: /easypaisa/i }).click();

    await page.waitForTimeout(300);
    expect(capturedUrl).toContain('provider=easypaisa');
  });

  test('switching back to All Online removes provider filter', async ({ page }) => {
    let lastUrl = '';
    await page.route(/\/owner\/payments\/transactions/, (route) => {
      lastUrl = route.request().url();
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: TRANSACTIONS, meta: { total: 3, limit: 15, offset: 0 } }),
      });
    });

    await page.goto(PAYMENTS_URL);
    await page.getByRole('tab', { name: /online transactions/i }).click();
    await page.getByRole('button', { name: /jazzcash/i }).click();
    await page.waitForTimeout(200);
    await page.getByRole('button', { name: /all online/i }).click();
    await page.waitForTimeout(300);

    expect(lastUrl).not.toContain('provider=');
  });
});

test.describe('Transactions Tab — Status Badges', () => {
  test.beforeEach(async ({ page }) => {
    await mockOwnerApis(page);
    await page.goto(PAYMENTS_URL);
    await page.getByRole('tab', { name: /online transactions/i }).click();
  });

  test('succeeded transaction shows Paid badge', async ({ page }) => {
    // tx-1 and tx-2 both have status='succeeded' → two 'Paid' badges — use .first()
    await expect(page.getByText('Paid').first()).toBeVisible();
  });

  test('pending transaction shows Pending badge', async ({ page }) => {
    await expect(page.getByText('Pending')).toBeVisible();
  });

  test('transaction shows order reference', async ({ page }) => {
    await expect(page.getByText(/Order #AABBCC/i)).toBeVisible();
  });

  test('transaction shows provider name', async ({ page }) => {
    // /jazzcash/i matches the "JazzCash" filter button AND tx-1, tx-3 rows — use .first()
    await expect(page.getByText(/jazzcash/i).first()).toBeVisible();
  });
});

test.describe('Transactions Tab — Pagination', () => {
  test('shows pagination when total > page size', async ({ page }) => {
    await page.route(/\/owner\/payments\/transactions/, (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: TRANSACTIONS,
          meta: { total: 40, limit: 15, offset: 0 },
        }),
      }),
    );

    await page.goto(PAYMENTS_URL);
    await page.getByRole('tab', { name: /online transactions/i }).click();

    // Pagination shows: "1-15 of 40" and page "1 / 3"
    await expect(page.getByText(/1.*40/)).toBeVisible();
    await expect(page.getByText(/1 \/ 3/)).toBeVisible();
  });

  test('next button loads offset=15', async ({ page }) => {
    let capturedOffset = '0';

    await page.route(/\/owner\/payments\/transactions/, (route) => {
      const url = new URL(route.request().url());
      capturedOffset = url.searchParams.get('offset') ?? '0';
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: TRANSACTIONS,
          meta: { total: 40, limit: 15, offset: parseInt(capturedOffset) },
        }),
      });
    });

    await page.goto(PAYMENTS_URL);
    await page.getByRole('tab', { name: /online transactions/i }).click();

    // Wait for pagination to render ("1 / 3"), then click next via the parent flex container
    await page.getByText('1 / 3').waitFor({ timeout: 5000 });
    await page.getByText('1 / 3').locator('..').getByRole('button').last().click();

    await page.waitForTimeout(300);
    expect(parseInt(capturedOffset)).toBe(15);
  });

  test('no pagination when total <= page size', async ({ page }) => {
    await mockOwnerApis(page); // only 3 transactions, no pagination needed
    await page.goto(PAYMENTS_URL);
    await page.getByRole('tab', { name: /online transactions/i }).click();
    // Pagination bar should not appear (3 < 15)
    await expect(page.getByText(/1 \/ 1/)).not.toBeVisible();
  });
});
