import { expect, test } from '@playwright/test';

const splashKey = 'orderslice-customer-splash-seen-v4';

test.use({ viewport: { width: 390, height: 844 } });

test.beforeEach(async ({ page }) => {
  await page.route('**/api/v1/customer/auth/me', route => route.fulfill({ status: 401, json: {} }));
  await page.route('**/api/v1/customer/zones', route => route.fulfill({ json: { data: { zones: [] } } }));
  await page.route('**/api/v1/customer/shops?*', route => route.fulfill({
    json: { data: { shops: [], pagination: { limit: 20, offset: 0, total: 0 } } },
  }));
  await page.addInitScript(() => {
    localStorage.setItem('orderslice-delivery-selection-v1', JSON.stringify({ lat: 31.45, lng: 73.08 }));
  });
});

test('shows a brief, non-blocking splash once per tab session', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-order-slice-launch', '');
  await expect(page.locator('.orderslice-launch')).toHaveCSS('pointer-events', 'none');
  await expect(page.locator('.orderslice-launch')).toBeHidden();
  expect(await page.evaluate(key => sessionStorage.getItem(key), splashKey)).toBe('true');

  await page.reload();
  await expect(page.locator('html')).not.toHaveAttribute('data-order-slice-launch');
  await expect(page.locator('.orderslice-launch')).toBeHidden();
});

test('keeps the splash hidden with reduced motion enabled', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-order-slice-launch', '');
  await expect(page.locator('.orderslice-launch')).toHaveCSS('display', 'none');
});

test('opens the native install prompt from the mobile menu', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Change delivery location' }).first()).toContainText('My delivery pin');
  await page.getByRole('button', { name: 'Open menu' }).click();
  await expect(page.getByRole('button', { name: 'Close menu' })).toBeVisible();
  const prevented = await page.evaluate(() => {
    const event = new Event('beforeinstallprompt', { cancelable: true });
    Object.assign(event, {
      prompt: async () => {
        document.body.dataset.installPrompted = 'true';
        return { outcome: 'accepted' };
      },
    });
    window.dispatchEvent(event);
    return event.defaultPrevented;
  });
  expect(prevented).toBe(true);
  await page.getByRole('button', { name: 'Install OrderSlice' }).click();
  await expect(page.locator('body')).toHaveAttribute('data-install-prompted', 'true');
  await expect(page.getByRole('button', { name: 'Install OrderSlice' })).toBeHidden();
});

test('shows iPhone installation instructions and serves a standalone manifest', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'userAgent', { value: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Safari/604.1' });
  });
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Change delivery location' }).first()).toContainText('My delivery pin');
  await page.getByRole('button', { name: 'Open menu' }).click();
  await expect(page.getByRole('button', { name: 'Close menu' })).toBeVisible();
  await page.getByRole('button', { name: 'Install OrderSlice' }).click();
  await expect(page.getByText(/tap Share, then Add to Home Screen/)).toBeVisible();

  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute('href', /manifest\.webmanifest/);
  const manifest = await page.request.get('/manifest.webmanifest');
  expect(manifest.ok()).toBe(true);
  expect(await manifest.json()).toMatchObject({
    display: 'standalone',
    start_url: '/',
    background_color: '#FFFFFF',
    icons: expect.arrayContaining([
      expect.objectContaining({ sizes: '192x192', type: 'image/png' }),
      expect.objectContaining({ sizes: '512x512', type: 'image/png', purpose: 'maskable' }),
    ]),
  });
});
