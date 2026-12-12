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

test('hydrates the homepage with the browser clock and opens a direct search URL', async ({ page }) => {
  const hydrationErrors: string[] = [];
  page.on('pageerror', error => {
    if (/hydrat/i.test(error.message)) hydrationErrors.push(error.message);
  });
  await page.clock.setFixedTime(new Date(2026, 0, 1, 8));
  await page.goto('/');
  await expect(page.getByText('Good Morning!', { exact: true })).toBeVisible();
  await page.goto('/?q=pizza');
  await expect(page.getByRole('searchbox', { name: 'Search restaurants and dishes' })).toHaveValue('pizza');
  expect(hydrationErrors).toEqual([]);
});

test('retires the development service worker and its stale build caches', async ({ page }) => {
  const config = await page.request.get('/pwa-config.js');
  test.skip(!(await config.text()).includes('"development":true'), 'Development worker only');
  await page.goto('/');
  expect(await page.evaluate(() => navigator.serviceWorker.getRegistration().then(Boolean))).toBe(false);

  await page.evaluate(async () => {
    await caches.open('static-vdev');
    await caches.open('public-v2-dev');
    await navigator.serviceWorker.register('/service-worker.js');
  });
  await expect.poll(() => page.evaluate(async () => ({
    registered: Boolean(await navigator.serviceWorker.getRegistration()),
    hasBuildCache: (await caches.keys()).some(name => name === 'static-vdev' || name === 'public-v2-dev'),
  }))).toEqual({ registered: false, hasBuildCache: false });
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
