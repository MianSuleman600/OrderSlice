/**
 * Shop Dashboard — Recipe Management
 * Covers: page layout, existing recipes table, menu item selector, ingredient section,
 *         save button state, back navigation
 */

import { test, expect } from '@playwright/test';
import { mockOwnerAuth, mockRecipeApis, RECIPES, MENU_ITEMS } from '../../helpers/mock-api';

const RECIPES_URL = '/dashboard/inventory/recipes';

test.beforeEach(async ({ page }) => {
  await mockOwnerAuth(page);
  await mockRecipeApis(page);
});

test.describe('Recipes — Page Layout', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(RECIPES_URL);
  });

  test('shows Recipe Builder heading', async ({ page }) => {
    await expect(page.getByRole('heading', { name: /recipe builder/i })).toBeVisible();
  });

  test('shows Back to Inventory link', async ({ page }) => {
    await expect(page.getByRole('link', { name: /back to inventory/i })).toBeVisible();
  });

  test('Back to Inventory navigates to /dashboard/inventory', async ({ page }) => {
    await page.getByRole('link', { name: /back to inventory/i }).click();
    await expect(page).toHaveURL(/\/dashboard\/inventory$/);
  });

  test('shows page description text', async ({ page }) => {
    await expect(page.getByText(/select a menu item.*add ingredients/i)).toBeVisible();
  });
});

test.describe('Recipes — Existing Recipes Table', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(RECIPES_URL);
  });

  test('shows Existing Recipes section header', async ({ page }) => {
    await expect(page.getByText('Existing Recipes')).toBeVisible();
  });

  test('shows total recipe count badge', async ({ page }) => {
    // RECIPES has 1 recipe → "1 total"
    await expect(page.getByText(`${RECIPES.length} total`)).toBeVisible();
  });

  test('shows Pepperoni Pizza recipe in table', async ({ page }) => {
    await expect(page.getByText(MENU_ITEMS[0].name)).toBeVisible();
  });

  test('shows All Sizes badge for base recipe (no variant)', async ({ page }) => {
    // recipe-1 has variantId=null → "All Sizes" badge
    await expect(page.getByText('All Sizes', { exact: true })).toBeVisible();
  });

  test('shows table column headers', async ({ page }) => {
    await expect(page.getByRole('columnheader', { name: /item/i })).toBeVisible();
    await expect(page.getByRole('columnheader', { name: /size.*scope/i })).toBeVisible();
  });

  test('shows Load Recipe / edit button for existing recipe', async ({ page }) => {
    // Each recipe row has a load/edit button
    await expect(page.getByRole('button').filter({ hasText: /load|edit/i }).first()).toBeVisible();
  });
});

test.describe('Recipes — Menu Item Selector', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(RECIPES_URL);
  });

  test('shows menu item selector section', async ({ page }) => {
    // The recipe builder has a selector for choosing a menu item
    await expect(page.getByText(/select.*menu item|choose.*item|menu item/i).first()).toBeVisible();
  });
});

test.describe('Recipes — Ingredients Section', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(RECIPES_URL);
  });

  test('shows Add Ingredient button', async ({ page }) => {
    await expect(page.getByRole('button', { name: /add ingredient/i })).toBeVisible();
  });
});

test.describe('Recipes — Save Section', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(RECIPES_URL);
  });

  test('Save Recipe button is visible', async ({ page }) => {
    await expect(page.getByRole('button', { name: /save recipe/i })).toBeVisible();
  });

  test('Save Recipe button is disabled when no menu item selected', async ({ page }) => {
    // No menu item is selected on load → save button should be disabled
    await expect(page.getByRole('button', { name: /save recipe/i })).toBeDisabled();
  });
});

test.describe('Recipes — Empty State', () => {
  test('shows empty recipes count when no recipes exist', async ({ page }) => {
    await page.route(/\/api\/v1\/inventory\/recipes/, (route) =>
      route.fulfill({
        status: 200, contentType: 'application/json',
        body: JSON.stringify({ data: [] }),
      }),
    );
    await page.goto(RECIPES_URL);
    await expect(page.getByText('0 total')).toBeVisible();
  });
});

test.describe('Recipes — Load Existing Recipe', () => {
  test('clicking load on existing recipe populates the form', async ({ page }) => {
    await page.goto(RECIPES_URL);

    // Click the load/edit button on the first recipe row
    const loadBtn = page.getByRole('button').filter({ hasText: /load|edit/i }).first();
    await loadBtn.click();

    await page.waitForTimeout(300);
    // After loading, the recipe sidebar or form should show the menu item name
    await expect(page.getByText(MENU_ITEMS[0].name).first()).toBeVisible();
  });
});
