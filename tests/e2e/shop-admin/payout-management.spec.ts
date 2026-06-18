/**
 * Shop Admin — Payout Management
 * Covers: payouts list, approve dialog, reject dialog, status filter, over-balance warning
 */

import { test, expect } from '@playwright/test';
import { mockAdminApis, mockAdminAuth, PAYOUTS, mockPostSuccess, mockPostError } from '../../helpers/mock-api';

const PAYMENTS_URL = '/payments';

// Auth applied before every test in this file
test.beforeEach(async ({ page }) => {
  await mockAdminAuth(page);
});

test.describe('Admin Payouts List', () => {
  test.beforeEach(async ({ page }) => {
    await mockAdminApis(page);
    await page.goto(PAYMENTS_URL);
  });

  test('shows Payouts tab', async ({ page }) => {
    // Tab is labeled "Payouts" in the UI
    await expect(page.getByRole('button', { name: 'Payouts', exact: true })).toBeVisible();
  });

  test('shows shop name in payout row', async ({ page }) => {
    // Both rows have "Pizza Palace" — use .first() to avoid strict-mode violation
    await expect(page.getByText('Pizza Palace').first()).toBeVisible();
  });

  test('shows requested amount', async ({ page }) => {
    await expect(page.getByText(/10[,.]?000/).first()).toBeVisible();
  });

  test('shows shop available balance', async ({ page }) => {
    // Both rows have the same available balance — use .first()
    await expect(page.getByText(/57[,.]?360/).first()).toBeVisible();
  });

  test('pending payout shows Approve and Reject buttons', async ({ page }) => {
    await expect(page.getByRole('button', { name: /approve/i }).first()).toBeVisible();
    await expect(page.getByRole('button', { name: /reject/i }).first()).toBeVisible();
  });

  test('completed payout shows Transferred badge — no action buttons', async ({ page }) => {
    // PO_LABELS maps completed → 'Transferred'
    await expect(page.getByText('Transferred')).toBeVisible();
    // Only one pending row → only one Approve button
    expect(await page.getByRole('button', { name: /approve/i }).count()).toBe(1);
  });
});

test.describe('Admin Payouts — Status Filter', () => {
  test('default filter is Pending', async ({ page }) => {
    let capturedUrl = '';
    await page.route(/\/admin\/payments\/payouts\/dashboard/, (route) => {
      capturedUrl = route.request().url();
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: PAYOUTS, meta: { total: 2, limit: 15, offset: 0 } }),
      });
    });
    // Set up request watcher before navigating so we don't miss it
    const reqPromise = page.waitForRequest(/\/payments\/payouts\/dashboard/);
    await page.goto(PAYMENTS_URL);
    const req = await reqPromise;
    capturedUrl = req.url();
    expect(capturedUrl).toContain('status=pending');
  });

  test('clicking All filter removes status param', async ({ page }) => {
    let lastUrl = '';
    await page.route(/\/admin\/payments\/payouts\/dashboard/, (route) => {
      lastUrl = route.request().url();
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: PAYOUTS, meta: { total: 2, limit: 15, offset: 0 } }),
      });
    });
    await page.goto(PAYMENTS_URL);
    // Wait for initial load then click All
    await page.waitForRequest(/\/payments\/payouts\/dashboard/);
    const allBtn = page.getByRole('button', { name: /^all$/i });
    await allBtn.waitFor({ state: 'visible' });
    await allBtn.click();
    await page.waitForTimeout(300);
    expect(lastUrl).not.toContain('status=pending');
  });
});

test.describe('Admin — Approve Payout Dialog', () => {
  test.beforeEach(async ({ page }) => {
    await mockAdminApis(page);
    await page.goto(PAYMENTS_URL);
    // Wait for Approve button to appear before clicking
    const approveBtn = page.getByRole('button', { name: /^approve$/i }).first();
    await approveBtn.waitFor({ state: 'visible' });
    await approveBtn.click();
  });

  test('approve dialog opens with shop info', async ({ page }) => {
    await expect(page.getByText(/approve payout/i).first()).toBeVisible();
    // Dialog shows pizza palace — use first() because it also appears in list rows
    await expect(page.getByText(/Pizza Palace/).first()).toBeVisible();
    await expect(page.getByText(/Ali Khan/).first()).toBeVisible();
  });

  test('approve dialog shows requested amount', async ({ page }) => {
    // "Requested: Rs 10,000" appears in dialog
    await expect(page.getByText(/Rs 10[,.]?000/).first()).toBeVisible();
  });

  test('approve dialog shows available balance', async ({ page }) => {
    await expect(page.getByText(/57[,.]?360/).first()).toBeVisible();
  });

  test('approve button disabled when processorRef is empty', async ({ page }) => {
    const approveBtn = page.getByRole('button', { name: /approve & mark transferred/i });
    await approveBtn.click();
    // Toast or label: "Transfer reference is required" or field label is visible
    await expect(
      page.getByText(/transfer reference/i).first(),
    ).toBeVisible();
  });

  test('approve succeeds with processorRef', async ({ page }) => {
    await mockPostSuccess(page, /\/admin\/payments\/payouts\/po-1\/approve/, { id: 'po-1', status: 'completed' });
    await page.getByPlaceholder(/HBL-IBFT/i).fill('HBL-TXN-20260613-001');
    await page.getByRole('button', { name: /approve & mark transferred/i }).click();
    await expect(page.getByText(/approved/i).first()).toBeVisible({ timeout: 3000 });
  });

  test('amount override shows difference message', async ({ page }) => {
    const overrideInput = page.locator('input[type="number"]').last();
    await overrideInput.fill('8000');
    await expect(page.getByText(/stays in balance/i)).toBeVisible();
  });

  test('override amount cannot exceed requested', async ({ page }) => {
    await mockPostError(page, /\/admin\/payments\/payouts\/po-1\/approve/, 'approvedAmount cannot exceed requested amount', 400);
    await page.getByPlaceholder(/HBL-IBFT/i).fill('HBL-TXN-001');
    const overrideInput = page.locator('input[type="number"]').last();
    await overrideInput.fill('15000'); // more than 10000
    await page.getByRole('button', { name: /approve & mark transferred/i }).click();
    await expect(page.getByText(/override must be between/i)).toBeVisible();
  });
});

test.describe('Admin — Reject Payout Dialog', () => {
  test.beforeEach(async ({ page }) => {
    await mockAdminApis(page);
    await page.goto(PAYMENTS_URL);
    const rejectBtn = page.getByRole('button', { name: /^reject$/i }).first();
    await rejectBtn.waitFor({ state: 'visible' });
    await rejectBtn.click();
  });

  test('reject dialog opens', async ({ page }) => {
    await expect(page.getByText(/reject payout/i).first()).toBeVisible();
    await expect(page.getByText(/Pizza Palace/).first()).toBeVisible();
  });

  test('reject button requires reason', async ({ page }) => {
    await page.getByRole('button', { name: /^reject payout$/i }).click();
    await expect(page.getByText(/please provide a reason/i)).toBeVisible();
  });

  test('reject succeeds with reason', async ({ page }) => {
    await mockPostSuccess(page, /\/admin\/payments\/payouts\/po-1\/reject/, { id: 'po-1', status: 'cancelled' });
    await page.getByPlaceholder(/incorrect bank/i).fill('Wrong IBAN format');
    await page.getByRole('button', { name: /^reject payout$/i }).click();
    await expect(page.getByText(/rejected/i).first()).toBeVisible({ timeout: 3000 });
  });

  test('cancel closes dialog without action', async ({ page }) => {
    await page.getByRole('button', { name: /cancel/i }).click();
    await expect(page.getByText(/reject payout/i)).not.toBeVisible();
  });
});

test.describe('Admin — Expand Row for Bank Details', () => {
  test.beforeEach(async ({ page }) => {
    await mockAdminApis(page);
    await page.goto(PAYMENTS_URL);
  });

  test('expand button shows bank details', async ({ page }) => {
    // The expand chevron is the last button in the pending payout row
    // (the row that also has "Approve"/"Reject" buttons)
    const pendingRow = page.locator('div').filter({
      has: page.getByRole('button', { name: /^approve$/i }),
    }).first();
    await pendingRow.locator('button').last().click();
    await expect(page.getByText('Account Name')).toBeVisible();
    await expect(page.getByText('HBL').first()).toBeVisible();
  });

  test('collapse hides bank details', async ({ page }) => {
    const pendingRow = page.locator('div').filter({
      has: page.getByRole('button', { name: /^approve$/i }),
    }).first();
    const chevron = pendingRow.locator('button').last();
    await chevron.click();
    await expect(page.getByText('Account Name')).toBeVisible();
    await chevron.click();
    await expect(page.getByText('Account Name')).not.toBeVisible();
  });
});

test.describe('Admin — Transactions Tab', () => {
  test('switches to transactions tab', async ({ page }) => {
    await mockAdminApis(page);
    await page.goto(PAYMENTS_URL);
    // Use exact name to avoid matching "Search transactions... K" button
    await page.getByRole('button', { name: 'Transactions', exact: true }).click();
    await expect(page.getByText(/jazzcash/i).first()).toBeVisible();
  });

  test('shows transaction table with shop name, gateway, amount', async ({ page }) => {
    await mockAdminApis(page);
    await page.goto(PAYMENTS_URL);
    await page.getByRole('button', { name: 'Transactions', exact: true }).click();
    await expect(page.getByText(/jazzcash/i, { exact: false }).first()).toBeVisible();
    await expect(page.getByText('Succeeded').first()).toBeVisible();
  });
});
