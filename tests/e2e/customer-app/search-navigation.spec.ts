import { expect, test } from '@playwright/test';
import { mockCustomerAuth } from '../../helpers/mock-api';

const shop = {
  id: 'pizza-shop', isAcceptingOrders: true, settings: null,
  profile: { shopName: 'Main Street Pizza', slug: 'main-street-pizza', avgRating: 4, totalReviews: 2 },
};

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    sessionStorage.setItem('orderslice-customer-splash-seen-v4', 'true');
    localStorage.setItem('orderslice-delivery-selection-v1', JSON.stringify({ lat: 31.45, lng: 72.96 }));
  });
  await page.route(/\/api\/v1\/.*\/auth\/me(?:\?|$)/, route => route.fulfill({ status: 401, json: {} }));
  await page.route(/\/api\/v1\/customer\/zones(?:\?|$)/, route => route.fulfill({ json: { data: { zones: [] } } }));
  await page.route(/\/api\/v1\/customer\/shops\?/, route => {
    const params = new URL(route.request().url()).searchParams;
    const match = params.get('search') === 'pizza' && params.get('lat') === '31.45';
    return route.fulfill({ json: { data: { shops: match ? [shop] : [], pagination: { offset: 0, limit: 20, total: match ? 1 : 0 } } } });
  });
  await page.route(/\/api\/v1\/customer\/shops\/pizza-shop\/menu/, route => route.fulfill({ json: { data: { categories: [], deals: [] } } }));
});

test('desktop navbar search opens results and stays in sync with the URL', async ({ page }) => {
  await page.goto('/support');
  const cart = page.getByRole('button', { name: 'Cart', exact: true });
  await cart.click();
  await expect(cart).toHaveAttribute('aria-expanded', 'true');
  await cart.click();
  await expect(cart).toHaveAttribute('aria-expanded', 'false');
  const navbar = page.getByRole('search', { name: 'Site search', exact: true });
  await navbar.getByRole('searchbox').fill(' pizza ');
  await navbar.getByRole('button', { name: 'Submit restaurant search' }).click();
  await expect(page).toHaveURL(/\?q=pizza$/);
  const form = page.getByRole('search', { name: 'Restaurant and dish search' });
  await expect(form.getByRole('searchbox')).toHaveValue('pizza');
  await expect(page.getByRole('link', { name: /Main Street Pizza/ })).toBeVisible();
  await page.reload();
  await expect(form.getByRole('searchbox')).toHaveValue('pizza');
  await form.getByRole('button', { name: 'Clear search' }).click();
  await expect(navbar.getByRole('searchbox')).toHaveValue('');
  await expect(page.getByText(/No restaurants matched/)).toHaveCount(0);
});

test('restaurant menu search matches dishes and restores focus on clear', async ({ page }) => {
  await page.route(/\/api\/v1\/customer\/shops\/main-street-pizza(?:\?|$)/, route => route.fulfill({
    json: { data: { shop: { ...shop.profile, id: shop.id, isAcceptingOrders: true, settings: null } } },
  }));
  await page.route(/\/api\/v1\/customer\/shops\/pizza-shop\/menu/, route => route.fulfill({
    json: { data: { categories: [{ id: 'pizza', name: 'Pizza', menuItems: ['Cheese Pizza', 'Chicken Pizza'].map((name, index) => ({
      id: `pizza-${index}`, name, sellingPrice: '500', variants: [], modifierGroups: [],
    })) }], deals: [] } },
  }));
  await page.goto('/shop/main-street-pizza');
  const input = page.getByRole('searchbox', { name: 'Search menu' });
  await expect(page.getByText('Cheese Pizza', { exact: true })).toBeVisible();
  await input.fill('  CHICKEN ');
  await expect(page.getByText('Cheese Pizza', { exact: true })).toBeHidden();
  await expect(page.getByText('Chicken Pizza', { exact: true })).toBeVisible();
  await input.fill('no such dish');
  await expect(page.getByText('No dishes match your search.')).toBeVisible();
  await page.getByRole('button', { name: 'Clear menu search' }).click();
  await expect(input).toBeFocused();
  await expect(page.getByText('Cheese Pizza', { exact: true })).toBeVisible();
});

test('saved restaurant search handles whitespace, no results, and clear', async ({ page }) => {
  await mockCustomerAuth(page);
  await page.route(/\/api\/v1\/customer\/saved(?:\?|$)/, route => route.fulfill({
    json: { data: [{ id: 'saved-1', shopId: shop.id, shop: {
      name: shop.profile.shopName, slug: shop.profile.slug, cuisineType: 'Italian', isAcceptingOrders: true,
    } }] },
  }));
  await page.goto('/stash');
  const input = page.getByRole('searchbox', { name: 'Search saved restaurants' });
  const savedShop = page.getByText(shop.profile.shopName, { exact: true });
  await expect(savedShop).toBeVisible();
  await input.fill('  ITALIAN  ');
  await expect(savedShop).toBeVisible();
  await input.fill('burgers');
  await expect(savedShop).toBeHidden();
  await expect(page.getByText(/No results for "burgers"/)).toBeVisible();
  await page.getByRole('button', { name: 'Clear search', exact: true }).click();
  await expect(input).toBeFocused();
  await expect(savedShop).toBeVisible();
});

test('mobile navbar opens search and the location picker supports Escape', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/support');
  await page.getByRole('link', { name: 'Search restaurants or dishes' }).click();
  const input = page.getByRole('searchbox', { name: 'Search restaurants and dishes' });
  await expect(input).toBeFocused();
  await input.fill('pizza');
  await expect(page.getByRole('link', { name: /Main Street Pizza/ })).toBeVisible();
  const trigger = page.getByRole('button', { name: /Delivery location:|Choose a delivery location/ });
  await trigger.click();
  const dialog = page.getByRole('dialog', { name: 'Deliver to' });
  await expect(dialog.getByRole('button', { name: 'Close delivery picker' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
  await expect(input).toHaveValue('pizza');
});
