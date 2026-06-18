/**
 * Shop Dashboard — Inventory Management
 * Covers: page layout, stats cards, stock registry table, add item dialog,
 *         movement history, empty state, filters
 */

import { test, expect } from '@playwright/test';
import { mockOwnerAuth, mockInventoryApis, INVENTORY_ITEMS, INVENTORY_STATS } from '../../helpers/mock-api';

const INVENTORY_URL = '/dashboard/inventory';

test.beforeEach(async ({ page }) => {
  await mockOwnerAuth(page);
  await mockInventoryApis(page);
});

test.describe('Inventory — Page Layout', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(INVENTORY_URL);
  });

  test('shows Inventory heading', async ({ page }) => {
    await expect(page.getByRole('heading', { name: /^inventory$/i })).toBeVisible();
  });

  test('shows Central Warehouse badge', async ({ page }) => {
    await expect(page.getByText(/central warehouse|warehouse/i).first()).toBeVisible();
  });

  test('shows Add Item button', async ({ page }) => {
    await expect(page.getByRole('button', { name: /add item|add/i }).first()).toBeVisible();
  });

  test('shows Recipes & Modifiers link', async ({ page }) => {
    await expect(page.getByRole('link', { name: /recipes/i })).toBeVisible();
  });

  test('Recipes link navigates to /dashboard/inventory/recipes', async ({ page }) => {
    await page.getByRole('link', { name: /recipes/i }).click();
    await expect(page).toHaveURL(/\/dashboard\/inventory\/recipes/);
  });

  test('shows Stock Registry section', async ({ page }) => {
    await expect(page.getByText(/stock registry/i)).toBeVisible();
  });

  test('shows Recent Movements section', async ({ page }) => {
    await expect(page.getByText(/recent movements/i)).toBeVisible();
  });
});

test.describe('Inventory — Stats Cards', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(INVENTORY_URL);
  });

  test('shows Total SKUs stat', async ({ page }) => {
    await expect(page.getByText('Total SKUs')).toBeVisible();
    await expect(page.getByText(String(INVENTORY_STATS.totalItems)).first()).toBeVisible();
  });

  test('shows Low Stock stat', async ({ page }) => {
    await expect(page.getByText('Low Stock')).toBeVisible();
    await expect(page.getByText(String(INVENTORY_STATS.lowStock)).first()).toBeVisible();
  });

  test('shows Out of Stock stat', async ({ page }) => {
    await expect(page.getByText('Out of Stock')).toBeVisible();
  });

  test('shows Stock Value stat', async ({ page }) => {
    await expect(page.getByText('Stock Value').first()).toBeVisible();
    // totalStockValue = 14600 → formatted with locale thousands separator (,/./space)
    await expect(page.getByText(/14.?600/).first()).toBeVisible();
  });
});

test.describe('Inventory — Stock Registry Table', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(INVENTORY_URL);
  });

  test('shows inventory item names', async ({ page }) => {
    // InventoryTable renders both mobile (h4) and desktop (p) versions; scope to <p> role
    // to avoid strict-mode violation from duplicate DOM + movements table cell.
    await expect(page.getByRole('paragraph').filter({ hasText: INVENTORY_ITEMS[0].name })).toBeVisible();
    await expect(page.getByRole('paragraph').filter({ hasText: INVENTORY_ITEMS[1].name })).toBeVisible();
  });

  test('shows inventory item SKUs', async ({ page }) => {
    await expect(page.getByRole('paragraph').filter({ hasText: INVENTORY_ITEMS[0].sku })).toBeVisible();
    await expect(page.getByRole('paragraph').filter({ hasText: INVENTORY_ITEMS[1].sku })).toBeVisible();
  });

  test('shows Adjust button for each item', async ({ page }) => {
    // Desktop table uses icon-only buttons (no text). Find action buttons in the
    // first table row's last cell (Actions column).
    const firstRow = page.locator('table tbody tr').first();
    await expect(firstRow).toBeVisible();
    const actionBtns = firstRow.locator('td').last().getByRole('button');
    await expect(actionBtns.first()).toBeVisible();
  });

  test('shows Edit button for each item', async ({ page }) => {
    const firstRow = page.locator('table tbody tr').first();
    await expect(firstRow).toBeVisible();
    const actionBtns = firstRow.locator('td').last().getByRole('button');
    await expect(actionBtns.nth(1)).toBeVisible();
  });
});

test.describe('Inventory — Add Item Dialog', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(INVENTORY_URL);
  });

  test('opens dialog when Add Item is clicked', async ({ page }) => {
    await page.getByRole('button', { name: /add item|^add$/i }).first().click();
    await expect(page.getByRole('dialog')).toBeVisible();
  });

  test('dialog contains SKU and Name inputs', async ({ page }) => {
    await page.getByRole('button', { name: /add item|^add$/i }).first().click();
    await expect(page.getByRole('dialog')).toBeVisible();
    // The form should have label-linked inputs for SKU and Name
    await expect(page.getByRole('dialog').getByRole('textbox').first()).toBeVisible();
  });

  test('dialog closes when Escape is pressed', async ({ page }) => {
    await page.getByRole('button', { name: /add item|^add$/i }).first().click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).not.toBeVisible();
  });
});

test.describe('Inventory — Stock Adjustment Dialog', () => {
  test('opens adjustment dialog when Adjust is clicked', async ({ page }) => {
    await page.goto(INVENTORY_URL);
    // Desktop table uses icon-only action buttons. Click the first action button
    // (Adjust/MinusCircle) in the first item row.
    const firstRow = page.locator('table tbody tr').first();
    await expect(firstRow).toBeVisible();
    await firstRow.locator('td').last().getByRole('button').first().click();
    await expect(page.getByRole('dialog')).toBeVisible();
  });
});

test.describe('Inventory — Movement History', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(INVENTORY_URL);
  });

  test('shows purchase movement type', async ({ page }) => {
    // INVENTORY_MOVEMENTS has type 'purchase'
    await expect(page.getByText(/purchase/i).first()).toBeVisible();
  });
});

test.describe('Inventory — Empty State', () => {
  test('shows empty state when no items exist', async ({ page }) => {
    await page.route(/\/api\/v1\/inventory\/items/, (route) =>
      route.fulfill({
        status: 200, contentType: 'application/json',
        body: JSON.stringify({ data: { items: [], nextCursor: null } }),
      }),
    );
    await page.goto(INVENTORY_URL);
    await expect(page.getByText(/no items found/i)).toBeVisible();
  });
});

test.describe('Inventory — Search Filter', () => {
  test('sends search param to API when typing in search', async ({ page }) => {
    await page.route(/\/api\/v1\/inventory\/items/, (route) =>
      route.fulfill({
        status: 200, contentType: 'application/json',
        body: JSON.stringify({ data: { items: [], nextCursor: null } }),
      }),
    );
    await page.goto(INVENTORY_URL);

    // Start watching for the debounced search request before filling the input
    const searchRequestPromise = page.waitForRequest(
      (req) => req.url().includes('/inventory/items') && req.url().includes('search=flour'),
    );
    const searchInput = page.getByPlaceholder(/search by item or sku/i);
    await searchInput.fill('flour');
    const searchReq = await searchRequestPromise; // waits up to assertionTimeout
    expect(searchReq.url()).toContain('search=flour');
  });
});
