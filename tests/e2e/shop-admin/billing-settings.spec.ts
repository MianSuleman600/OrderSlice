import { expect, test } from '@playwright/test';
import { MOCK_ADMIN_USER, mockAdminAuth } from '../../helpers/mock-api';

test('Finance corrects a receipt with a reason and sees the original and adjustment', async ({ page }) => {
  await page.route('**/api/v1/admin/**', route => route.fulfill({ json: { data: [] } }));
  await mockAdminAuth(page);
  await page.route('**/api/v1/admin/auth/me', route => route.fulfill({
    json: { data: { user: { ...MOCK_ADMIN_USER, adminAccess: 'finance' } } },
  }));
  await page.route('**/api/v1/admin/auth/activity', route => route.fulfill({ status: 204 }));
  await page.route('**/api/v1/admin/subscriptions?*', route => route.fulfill({ json: { data: { subscriptions: [{
    id: 'sub-1', shopId: 'shop-1', planId: 'hybrid', status: 'active', orderCount: 0,
    shop: { profile: { shopName: 'Test Kitchen' } },
  }] } } }));

  const receipt = 'receipt-15';
  const reason = 'Matched the amount on the vendor receipt';
  const at = '2026-12-14T12:00:00.000Z';
  let adjusted = false;
  await page.route('**/api/v1/admin/hybrid-billing/shop-1', route => route.fulfill({ json: { data: {
    status: 'active', cycle: { startsAt: at, endsAt: '2027-01-14T12:00:00.000Z' }, monthlyFeePaisa: 139900,
    orderFeePaisa: 600, balancePaisa: adjusted ? -39900 : 0, billedOrders: 0, orderFeesPaisa: 0,
  } } }));
  await page.route('**/api/v1/admin/hybrid-billing/shop-1/statement', route => route.fulfill({ json: { data: [
    { type: 'payment', reference: receipt, at, amountPaisa: 139900, creditPaisa: 0 },
    ...(adjusted ? [{
      type: 'payment_correction', correctionId: 'correction-1', reference: receipt, at, amountPaisa: -39900,
      creditPaisa: 0, previousAmountPaisa: 139900, correctedAmountPaisa: 100000, reason,
    }] : []),
  ] } }));
  await page.route(/\/hybrid-billing\/shop-1\/payment-corrections(?:\?|$)/, route => {
    if (route.request().method() === 'POST') {
      expect(route.request().postDataJSON()).toEqual({
        requestId: expect.any(String), reference: receipt, expectedAmountPaisa: 139900, correctedAmountPaisa: 100000, reason,
      });
      adjusted = true;
      return route.fulfill({ status: 201, json: { data: {} } });
    }
    expect(new URL(route.request().url()).searchParams.get('reference')).toBe(receipt);
    return route.fulfill({ json: { data: { reference: receipt, amountPaisa: 139900, currentAmountPaisa: 139900 } } });
  });

  await page.goto('/subscriptions');
  await page.getByRole('button', { name: 'Billing', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Test Kitchen' });
  await dialog.getByRole('button', { name: 'Correct payment', exact: true }).click();
  await dialog.getByLabel('Payment reference', { exact: true }).fill(receipt);
  await dialog.getByRole('button', { name: 'Find payment' }).click();
  await dialog.getByLabel('Corrected total (PKR)').fill('1000');
  await dialog.getByLabel('Correction reason').fill(reason);
  await dialog.getByRole('button', { name: 'Review correction' }).click();
  await dialog.getByRole('button', { name: 'Save correction' }).click();
  await expect(dialog.getByText(reason, { exact: false })).toBeVisible();
  await expect(dialog.getByText('Outstanding balance')).toBeVisible();
  await expect(dialog.getByText(/Paid period ends/)).toBeVisible();
});

test('Hybrid renewals open the correct billing panel and refresh after a payment', async ({ page }) => {
  await page.route('**/api/v1/admin/**', route => route.fulfill({ json: { data: [] } }));
  await mockAdminAuth(page);
  await page.route('**/api/v1/admin/auth/activity', route => route.fulfill({ status: 204 }));
  await page.route('**/api/v1/admin/subscriptions?*', route => route.fulfill({ json: { data: { subscriptions: [] } } }));

  let paid = false;
  const shopId = 'test-shop';
  const dueAt = '2026-12-14T12:00:00.000Z';
  await page.route('**/api/v1/admin/subscriptions/hybrid-renewals?*', route => {
    const params = new URL(route.request().url()).searchParams;
    const rows = paid || params.get('filter') === 'trial_ending' ? [] : [{
      shopId, shopName: 'Test Kitchen', status: 'awaiting_payment', dueAt,
      availableCreditPaisa: 0, paymentNeededPaisa: 149_925, trialEnding: false, paymentNeeded: true, orderingPaused: true,
    }];
    return route.fulfill({ json: { data: { rows, page: 1, totalPages: 1, total: rows.length } } });
  });
  await page.route(`**/api/v1/admin/hybrid-billing/${shopId}`, route => route.fulfill({ json: { data: {
    status: paid ? 'active' : 'awaiting_payment', monthlyFeePaisa: 149_925, orderFeePaisa: 600,
    balancePaisa: 0, amountToStartPaisa: paid ? 0 : 149_925, billedOrders: 0, orderFeesPaisa: 0, cycle: null,
  } } }));
  await page.route(`**/api/v1/admin/hybrid-billing/${shopId}/payments`, route => {
    expect(route.request().postDataJSON()).toEqual({ amountPaisa: 149_925, reference: 'receipt-1' });
    paid = true;
    return route.fulfill({ json: { data: {} } });
  });

  await page.goto('/subscriptions');
  await page.getByRole('button', { name: 'Hybrid Renewals' }).click();
  const filter = page.getByLabel('Follow-up reason');
  await filter.selectOption('trial_ending');
  await expect(page.getByText('No shops match this follow-up view.')).toBeVisible();
  await filter.selectOption('ordering_paused');
  const row = page.getByRole('row', { name: /Test Kitchen/ });
  await expect(row).toContainText('1,499.25');
  await row.getByRole('button', { name: 'Open billing for Test Kitchen' }).click();
  const billing = page.getByRole('dialog', { name: 'Test Kitchen' });
  await billing.getByLabel('Amount (PKR)', { exact: true }).fill('1499.25');
  await billing.getByLabel('Receipt reference').fill('receipt-1');
  await billing.getByRole('button', { name: 'Record payment', exact: true }).click();
  await expect(page.getByText('Billing updated')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByText('No shops match this follow-up view.')).toBeVisible();
});

test('platform settings persist and future Hybrid pricing is scheduled in PKR', async ({ page }) => {
  await mockAdminAuth(page);
  await page.route('**/api/v1/admin/profile', route => route.fulfill({ json: { data: MOCK_ADMIN_USER } }));
  await page.route('**/api/v1/admin/auth/activity', route => route.fulfill({ status: 204 }));
  await page.route('**/api/v1/admin/notifications?*', route => route.fulfill({ json: { data: [] } }));
  let settings = { emailNotifications: true, autoApproveShops: false, commissionRate: 0.05 };
  await page.route('**/api/v1/admin/settings', route => {
    if (route.request().method() === 'PUT') {
      expect(route.request().postDataJSON()).toEqual({ emailNotifications: false, autoApproveShops: true });
      settings = { ...settings, ...route.request().postDataJSON() };
    }
    return route.fulfill({ json: { data: settings } });
  });
  const current = { effectiveAt: '1970-01-01T00:00:00.000Z', monthlyFeePaisa: 139900, orderFeePaisa: 600, trialMonths: 1 };
  let scheduled: typeof current | null = null;
  await page.route('**/api/v1/admin/hybrid-pricing', route => {
    if (route.request().method() === 'POST') {
      const payload = route.request().postDataJSON();
      expect(payload).toEqual({
        monthlyFeePaisa: 159900, orderFeePaisa: 800, trialMonths: 2, effectiveAt: '2029-01-09T19:00:00.000Z',
      });
      scheduled = payload;
    }
    return route.fulfill({ json: { data: { current, scheduled } } });
  });
  await page.goto('/settings');
  await page.getByRole('switch', { name: 'Email notifications' }).click();
  await page.getByRole('switch', { name: 'Auto-approve shops' }).click();
  await page.getByRole('button', { name: 'Save settings' }).click();
  await expect(page.getByText('Settings saved.')).toBeVisible();
  await page.reload();
  await expect(page.getByRole('switch', { name: 'Email notifications' })).not.toBeChecked();
  await expect(page.getByRole('switch', { name: 'Auto-approve shops' })).toBeChecked();

  await page.getByLabel('Monthly fee (PKR)', { exact: true }).fill('1599');
  await page.getByLabel('Completed-order fee (PKR)').fill('8');
  await page.getByLabel('Trial months (0 disables new trials)').fill('2');
  await page.getByLabel('Effective date at midnight PKT (optional)').fill('2029-01-10');
  await page.getByRole('button', { name: 'Publish rate change' }).click();
  await expect(page.getByText(/Scheduled for/)).toBeVisible();
  await expect(page.getByText(/1,599.*2 month free trial/)).toBeVisible();
  await expect(page.getByText(/1,399.*1 month free trial/)).toBeVisible();
});

test('finance shows actual Hybrid balances and exports a shop statement', async ({ page }) => {
  await mockAdminAuth(page);
  await page.route('**/api/v1/admin/auth/me', route => route.fulfill({
    json: { data: { user: { ...MOCK_ADMIN_USER, adminAccess: 'finance' } } },
  }));
  await page.route('**/api/v1/admin/profile', route => route.fulfill({ json: { data: MOCK_ADMIN_USER } }));
  await page.route('**/api/v1/admin/auth/activity', route => route.fulfill({ status: 204 }));
  await page.route('**/api/v1/admin/notifications?*', route => route.fulfill({ json: { data: [] } }));
  await page.route('**/api/v1/admin/finance/shops', route => route.fulfill({ json: { data: [{ id: 'shop-1', name: 'Test Kitchen' }] } }));
  const totals = {
    monthlyChargesPaisa: 139900, orderChargesPaisa: 600, chargedPaisa: 140500, collectedPaisa: 120000,
    refundCreditsPaisa: 600, outstandingPaisa: 19900, availableCreditPaisa: 0,
  };
  await page.route('**/api/v1/admin/finance', route => route.fulfill({ json: { data: {
    summary: { totalGrossSales: 10000, totalOrders: 1, totalPendingPayouts: 0, paidSettlements: 0, activeSubscriptions: 0 },
    settlements: [],
    hybridBilling: { totals, shops: [{ ...totals, shopId: 'shop-1', shopName: 'Test Kitchen' }] },
  } } }));
  await page.route('**/api/v1/admin/reports/hybrid-statement/download?shopId=shop-1', route => route.fulfill({
    contentType: 'text/csv', body: 'type,reference,amountPKR\npayment,receipt-1,1200.00',
  }));
  await page.goto('/finance');
  await page.getByRole('combobox', { name: 'Filter by shop' }).click();
  await expect(page.getByRole('option', { name: 'Test Kitchen' })).toBeVisible();
  await page.keyboard.press('Escape');
  const row = page.getByRole('row', { name: /Test Kitchen/ });
  await expect(row).toContainText('1,405');
  await expect(row).toContainText('1,200');
  await expect(row).toContainText('199');
  const downloaded = page.waitForEvent('download');
  await row.getByRole('button', { name: 'Download CSV' }).click();
  expect((await downloaded).suggestedFilename()).toBe('hybrid-statement-report.csv');
});
