import { expect, test } from '@playwright/test';
import { mockCustomerAuth } from '../../helpers/mock-api';

test('cart sign-in offers email and Google without name-and-phone entry', async ({ page }) => {
  await page.route('**/api/v1/customer/auth/me', route => route.fulfill({ status: 401, json: {} }));
  await page.goto('/cart');
  await expect(page.getByText('Welcome back')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Continue with Google' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Continue with name and phone' })).toHaveCount(0);
});

test('Google callback exchanges a session once and returns to the cart', async ({ page }) => {
  await mockCustomerAuth(page);
  await page.route('**/api/v1/customer/cart', route => route.fulfill({ json: { data: { cart: null } } }));
  await page.addInitScript(() => sessionStorage.setItem('orderslice-google-return-path', '/cart'));
  let attempts = 0;
  await page.route('**/api/v1/customer/auth/social-login', route => {
    attempts++;
    expect(route.request().postDataJSON()).toMatchObject({ provider: 'google', accessToken: 'test-only', refreshToken: 'test-only-refresh' });
    return route.fulfill({ json: { success: true } });
  });
  await page.goto('/auth/callback#access_token=test-only&refresh_token=test-only-refresh');
  await expect(page).toHaveURL(/\/cart$/);
  await expect(page.getByText('Your cart is empty')).toBeVisible();
  expect(attempts).toBe(1);
});

test('Google callback failure returns to the cart sign-in prompt', async ({ page }) => {
  await page.route('**/api/v1/customer/auth/me', route => route.fulfill({ status: 401, json: {} }));
  await page.route('**/api/v1/customer/auth/social-login', route => route.fulfill({ status: 401, json: {} }));
  await page.goto('/auth/callback#access_token=test-only&refresh_token=test-only-refresh');
  await expect(page).toHaveURL(/\/cart\?signin=google-failed$/);
  await expect(page.getByText('Sign in to view your cart')).toBeVisible();
});
