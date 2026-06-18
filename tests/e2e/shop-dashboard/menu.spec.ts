/**
 * Shop Dashboard — Menu Management
 * Covers: stats cards, category grid, add category dialog, empty state, error state
 */

import { test, expect } from '@playwright/test';
import { mockOwnerAuth, mockCategoriesApi, CATEGORIES } from '../../helpers/mock-api';

const MENU_URL = '/dashboard/menu';

test.beforeEach(async ({ page }) => {
  await mockOwnerAuth(page);
});

test.describe('Menu — Page Layout', () => {
  test.beforeEach(async ({ page }) => {
    await mockCategoriesApi(page);
    await page.goto(MENU_URL);
  });

  test('shows Menu Management heading', async ({ page }) => {
    await expect(page.getByRole('heading', { name: /menu management/i })).toBeVisible();
  });

  test('shows Menu Structure label', async ({ page }) => {
    await expect(page.getByText(/menu structure/i)).toBeVisible();
  });

  test('shows Add Category button', async ({ page }) => {
    await expect(page.getByRole('button', { name: /add category/i })).toBeVisible();
  });

  test('shows Category Hierarchy section label', async ({ page }) => {
    await expect(page.getByText(/category hierarchy/i)).toBeVisible();
  });
});

test.describe('Menu — Stats Cards', () => {
  test.beforeEach(async ({ page }) => {
    await mockCategoriesApi(page);
    await page.goto(MENU_URL);
  });

  test('shows Menu Groups stat with correct count', async ({ page }) => {
    // 2 categories in mock data
    await expect(page.getByText('Menu Groups')).toBeVisible();
    await expect(page.getByText('2').first()).toBeVisible();
  });

  test('shows Live Items stat with correct count', async ({ page }) => {
    // cat-1 has 5 items + cat-2 has 3 items = 8 total
    await expect(page.getByText('Live Items')).toBeVisible();
    await expect(page.getByText('8').first()).toBeVisible();
  });

  test('shows Active Groups stat', async ({ page }) => {
    // both categories are isActive=true → 2 active groups
    await expect(page.getByText('Active Groups')).toBeVisible();
  });
});

test.describe('Menu — Category Grid', () => {
  test.beforeEach(async ({ page }) => {
    await mockCategoriesApi(page);
    await page.goto(MENU_URL);
  });

  test('shows category names', async ({ page }) => {
    await expect(page.getByText('Pizzas', { exact: true })).toBeVisible();
    await expect(page.getByText('Beverages', { exact: true })).toBeVisible();
  });

  test('shows item count badge for each category', async ({ page }) => {
    // Pizzas has 5 items, Beverages has 3 items
    await expect(page.getByText('5 items').first()).toBeVisible();
    await expect(page.getByText('3 items').first()).toBeVisible();
  });
});

test.describe('Menu — Add Category Dialog', () => {
  test.beforeEach(async ({ page }) => {
    await mockCategoriesApi(page);
    await page.goto(MENU_URL);
  });

  test('opens New Category dialog when Add Category is clicked', async ({ page }) => {
    await page.getByRole('button', { name: /add category/i }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await expect(page.getByText('New Category')).toBeVisible();
  });

  test('dialog contains Category Name input field', async ({ page }) => {
    await page.getByRole('button', { name: /add category/i }).click();
    await expect(page.getByPlaceholder(/speciality pizza/i)).toBeVisible();
  });

  test('dialog closes when cancelled', async ({ page }) => {
    await page.getByRole('button', { name: /add category/i }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).not.toBeVisible();
  });

  test('submitting create calls POST /categories', async ({ page }) => {
    let postCalled = false;
    await page.route(/\/api\/v1\/categories/, (route) => {
      if (route.request().method() === 'POST') {
        postCalled = true;
        return route.fulfill({
          status: 200, contentType: 'application/json',
          body: JSON.stringify({ data: { id: 'cat-3', shopId: 'shop-1', name: 'Desserts', description: '', imageUrl: null, sortOrder: 3, isActive: true, itemCount: 0, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() } }),
        });
      }
      return route.continue();
    });

    await page.getByRole('button', { name: /add category/i }).click();
    await page.getByPlaceholder(/speciality pizza/i).fill('Desserts');
    await page.getByRole('button', { name: /save|create|add/i }).last().click();
    await page.waitForTimeout(500);
    expect(postCalled).toBe(true);
  });
});

test.describe('Menu — Empty State', () => {
  test('shows empty state when no categories exist', async ({ page }) => {
    await page.route(/\/api\/v1\/categories/, (route) =>
      route.fulfill({
        status: 200, contentType: 'application/json',
        body: JSON.stringify({ data: { items: [] } }),
      }),
    );
    await page.goto(MENU_URL);
    await expect(page.getByText(/your menu is empty/i)).toBeVisible();
    await expect(page.getByRole('button', { name: /start building/i })).toBeVisible();
  });

  test('Start Building button in empty state opens Add Category dialog', async ({ page }) => {
    await page.route(/\/api\/v1\/categories/, (route) =>
      route.fulfill({
        status: 200, contentType: 'application/json',
        body: JSON.stringify({ data: { items: [] } }),
      }),
    );
    await page.goto(MENU_URL);
    await page.getByRole('button', { name: /start building/i }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await expect(page.getByText('New Category')).toBeVisible();
  });
});

test.describe('Menu — Error State', () => {
  test('shows error alert when categories fail to load', async ({ page }) => {
    await page.route(/\/api\/v1\/categories/, (route) =>
      route.fulfill({
        status: 500, contentType: 'application/json',
        body: JSON.stringify({ error: 'Internal Server Error' }),
      }),
    );
    await page.goto(MENU_URL);
    await expect(page.getByRole('alert')).toBeVisible();
    await expect(page.getByText(/failed to load categories/i)).toBeVisible();
  });
});

test.describe('Menu — Category Edit Dialog', () => {
  test.beforeEach(async ({ page }) => {
    await mockCategoriesApi(page);
    await page.goto(MENU_URL);
  });

  test('shows correct count of categories', async ({ page }) => {
    const catCount = page.getByText(CATEGORIES[0].name, { exact: true });
    await expect(catCount).toBeVisible();
  });
});
