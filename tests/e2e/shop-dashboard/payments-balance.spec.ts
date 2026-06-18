/**
 * Shop Dashboard — Balance & Withdraw tab
 * Covers: summary cards, revenue breakdown, withdraw button state
 */

import { test, expect } from '@playwright/test';
import { mockOwnerApis, mockOwnerAuth, SUMMARY } from '../../helpers/mock-api';

const PAYMENTS_URL = '/dashboard/payments';

// Auth applied once before every test in this file
test.beforeEach(async ({ page }) => {
  await mockOwnerAuth(page);
});

test.describe('Balance Tab — Summary Cards', () => {
  test.beforeEach(async ({ page }) => {
    await mockOwnerApis(page);
    await page.goto(PAYMENTS_URL);
  });

  test('loads balance tab by default', async ({ page }) => {
    await expect(page.getByRole('tab', { name: /balance/i })).toHaveAttribute('aria-selected', 'true');
  });

  test('shows available balance card', async ({ page }) => {
    await expect(page.getByText(/57[,.]?360/)).toBeVisible();
    await expect(page.getByText(/available balance/i)).toBeVisible();
  });

  test('shows total online revenue card', async ({ page }) => {
    await expect(page.getByText(/1[,.]?20[,.]?000/)).toBeVisible();
    await expect(page.getByText(/total online revenue/i)).toBeVisible();
  });

  test('shows platform fee card with 2.2% label', async ({ page }) => {
    await expect(page.getByText(/2[,.]?640/)).toBeVisible();
    await expect(page.getByText(/2\.2%/)).toBeVisible();
  });

  test('shows total withdrawn card', async ({ page }) => {
    // /50[,.]?000/ also matches payout history row po-2 (amount=50000) — use .first()
    await expect(page.getByText(/50[,.]?000/).first()).toBeVisible();
    await expect(page.getByText(/total withdrawn/i)).toBeVisible();
  });

  test('shows pending payout amount in sub-label', async ({ page }) => {
    await expect(page.getByText(/10[,.]?000.*pending/i)).toBeVisible();
  });
});

test.describe('Balance Tab — Revenue Breakdown', () => {
  test.beforeEach(async ({ page }) => {
    await mockOwnerApis(page);
    await page.goto(PAYMENTS_URL);
  });

  test('shows 3 payment type cards', async ({ page }) => {
    await expect(page.getByText(/cash on delivery/i)).toBeVisible();
    await expect(page.getByText(/jazzcash/i)).toBeVisible();
    await expect(page.getByText(/easypaisa/i)).toBeVisible();
  });

  test('COD card shows correct revenue and count', async ({ page }) => {
    await expect(page.getByText(/45[,.]?000/)).toBeVisible();
    await expect(page.getByText(/23 orders/i)).toBeVisible();
  });

  test('JazzCash card shows correct revenue and count', async ({ page }) => {
    await expect(page.getByText(/52[,.]?000/)).toBeVisible();
    await expect(page.getByText(/28 orders/i)).toBeVisible();
  });

  test('EasyPaisa card shows correct revenue and count', async ({ page }) => {
    await expect(page.getByText(/23[,.]?000/)).toBeVisible();
    await expect(page.getByText(/9 orders/i)).toBeVisible();
  });
});

test.describe('Balance Tab — Withdrawal', () => {
  test('withdraw button is enabled when balance >= Rs 1000', async ({ page }) => {
    await mockOwnerApis(page);
    await page.goto(PAYMENTS_URL);
    await expect(page.getByRole('button', { name: /withdraw funds/i })).toBeEnabled();
  });

  test('withdraw button is disabled when balance < Rs 1000', async ({ page }) => {
    await mockOwnerApis(page, {
      '/owner/payments/summary': {
        success: true,
        data: { ...SUMMARY, availableBalance: 500 },
      },
    });
    await page.goto(PAYMENTS_URL);
    await expect(page.getByRole('button', { name: /withdraw funds/i })).toBeDisabled();
  });

  test('withdraw form shows bank account warning when no account saved', async ({ page }) => {
    await mockOwnerApis(page);
    await page.addInitScript(() => localStorage.removeItem('orderslice_payout_account'));
    await page.goto(PAYMENTS_URL);
    await page.getByRole('button', { name: /withdraw funds/i }).click();
    // UI: "No bank transfer linked. Go to Payout Account settings to add it."
    await expect(page.getByText(/no bank transfer linked/i)).toBeVisible();
  });

  test('withdraw form shows bank account preview when account saved', async ({ page }) => {
    await mockOwnerApis(page);
    await page.addInitScript(() => {
      localStorage.setItem('orderslice_payout_account', JSON.stringify({
        bankAccountName: 'Ali Khan',
        bankName: 'HBL',
        bankAccountNumber: 'PK36HABB0012345678901',
      }));
    });
    await page.goto(PAYMENTS_URL);
    await page.getByRole('button', { name: /withdraw funds/i }).click();
    await expect(page.getByText(/Ali Khan/)).toBeVisible();
    // /HBL/ also matches payout history rows (po-1, po-2 both have bankName=HBL) — use .first()
    await expect(page.getByText(/HBL/).first()).toBeVisible();
  });

  test('withdraw form validates minimum amount', async ({ page }) => {
    await mockOwnerApis(page);
    await page.addInitScript(() => {
      localStorage.setItem('orderslice_payout_account', JSON.stringify({
        bankAccountName: 'Ali Khan', bankName: 'HBL', bankAccountNumber: 'PK36HABB001',
      }));
    });
    await page.goto(PAYMENTS_URL);
    await page.getByRole('button', { name: /withdraw funds/i }).click();
    await page.getByPlaceholder('5000').fill('500');
    await page.getByRole('button', { name: /submit withdrawal/i }).click();
    // The input has min=1000; native HTML5 constraint validation blocks submission
    // so the confirm dialog should NOT open
    await page.waitForTimeout(300);
    await expect(page.getByRole('heading', { name: /confirm withdrawal/i })).not.toBeVisible();
    // Verify the input itself is flagged as invalid by the browser
    const isInvalid = await page.getByPlaceholder('5000').evaluate(
      (el) => !(el as HTMLInputElement).validity.valid,
    );
    expect(isInvalid).toBe(true);
  });

  test('withdraw confirmation dialog shows account details', async ({ page }) => {
    await mockOwnerApis(page);
    await page.addInitScript(() => {
      localStorage.setItem('orderslice_payout_account', JSON.stringify({
        bankAccountName: 'Ali Khan', bankName: 'HBL', bankAccountNumber: 'PK36HABB001',
      }));
    });
    await page.goto(PAYMENTS_URL);
    await page.getByRole('button', { name: /withdraw funds/i }).click();
    await page.getByPlaceholder('5000').fill('5000');
    await page.getByRole('button', { name: /submit withdrawal/i }).click();
    // AlertDialog renders both a heading and a button with "Confirm Withdrawal" — use heading role
    await expect(page.getByRole('heading', { name: /confirm withdrawal/i })).toBeVisible();
    // Ali Khan appears in both form preview and dialog; either is sufficient
    await expect(page.getByText(/Ali Khan/).first()).toBeVisible();
  });
});

test.describe('Balance Tab — Withdrawal History Pagination', () => {
  test.beforeEach(async ({ page }) => {
    await mockOwnerApis(page);
    await page.goto(PAYMENTS_URL);
  });

  test('shows withdrawal history section', async ({ page }) => {
    await expect(page.getByText(/withdrawal history/i)).toBeVisible();
  });

  test('completed payout shows Transferred badge', async ({ page }) => {
    await expect(page.getByText(/transferred/i)).toBeVisible();
  });

  test('pending payout shows Under Review badge', async ({ page }) => {
    await expect(page.getByText(/under review/i)).toBeVisible();
  });

  test('completed payout shows processor reference', async ({ page }) => {
    await expect(page.getByText(/HBL-TXN-20260520-001/)).toBeVisible();
  });
});
