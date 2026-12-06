import { expect, test } from '@playwright/test';

test('name and phone start guest checkout without an OTP step', async ({ page }) => {
  const guest = {
    id: '9a4b0bb2-67d6-4d3a-81bc-78d753e4d479', role: 'customer', customerId: 'guest-customer',
    email: null, emailVerified: false, isGuest: true, fullName: 'Guest Test', phone: '+923001234567',
  };
  let signedIn = false;
  await page.route('**/api/v1/customer/auth/me', route => route.fulfill(signedIn
    ? { json: { success: true, data: { user: guest } } }
    : { status: 401, json: { success: false } }));
  await page.route('**/api/v1/customer/auth/guest-checkout', route => {
    expect(route.request().postDataJSON()).toEqual({ fullName: 'Guest Test', phone: '03001234567' });
    signedIn = true;
    return route.fulfill({
      status: 201,
      headers: { 'set-cookie': 'customer_access_token=guest-test; Path=/; HttpOnly; SameSite=Lax' },
      json: { success: true, data: { user: guest } },
    });
  });
  await page.route('**/api/v1/customer/cart', route => route.fulfill({ json: { data: { cart: null } } }));
  await page.route('**/api/v1/customer/addresses', route => route.fulfill({ json: { data: { addresses: [] } } }));

  await page.goto('/login?next=/cart');
  await page.getByRole('button', { name: 'Continue with name and phone' }).click();
  await page.getByLabel('Your name').fill('Guest Test');
  await page.getByLabel('Pakistani mobile number').fill('03001234567');
  await page.getByRole('button', { name: 'Continue as guest' }).click();
  await expect(page).toHaveURL(/\/cart$/);
  await expect(page.getByRole('dialog', { name: 'Authentication' })).not.toBeVisible();
  expect(signedIn).toBe(true);
});
