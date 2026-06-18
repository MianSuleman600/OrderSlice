import type { Page, Route } from '@playwright/test';

// ── Auth mock data ────────────────────────────────────────────────────────────

export const MOCK_CUSTOMER_USER = {
  id: 'user-test-1', email: 'customer@test.com', role: 'customer',
  fullName: 'Test Customer', emailVerified: true, customerId: 'cust-1',
};

export const MOCK_OWNER_USER = {
  id: 'user-owner-1', email: 'owner@test.com', role: 'owner',
  fullName: 'Test Owner', emailVerified: true,
  shopId: 'shop-1', shopName: 'Pizza Palace',
  planFeatures: { pushNotifications: true, onlinePayments: true, advancedReports: true, loyaltyProgram: false },
};

export const MOCK_ADMIN_USER = {
  id: 'user-admin-1', email: 'admin@test.com', role: 'admin',
  fullName: 'Test Admin', emailVerified: true,
};

/**
 * Sets the customer_access_token cookie so the Next.js middleware lets the
 * request through (bypasses server-side auth redirect on /cart, /orders, etc.)
 * AND mocks the /auth/me API so the React auth hook returns a logged-in user.
 *
 * Also mocks navbar/layout endpoints (notifications, saved-shops) that fire
 * automatically when isAuthenticated=true. Without these, an unmocked request
 * can hit a local backend and return 401, which triggers the apiClient refresh
 * interceptor. If the refresh also fails, triggerAuthModal() opens the login
 * modal over the page — blocking click() actions in Payment Methods tests.
 */
export async function mockCustomerAuth(page: Page) {
  await page.context().addCookies([{
    name:   'customer_access_token',
    value:  'e2e-test-customer-token',
    domain: 'localhost',
    path:   '/',
  }]);

  // Suppress UI overlays that block click() actions in tests:
  //   - SplashScreenGate: shows a 2.5s loading screen on first visit
  //     (checks sessionStorage key 'orderslice-customer-splash-seen-v3')
  //   - LocationContext: shows a location permission prompt after 1.5s
  //     when no location is cached (dismissed by setting 'os_location_prompt_dismissed')
  // addInitScript runs before every page navigation so these are always set.
  await page.addInitScript(() => {
    sessionStorage.setItem('orderslice-customer-splash-seen-v3', 'true');
    localStorage.setItem('os_location_prompt_dismissed', 'true');
  });

  // Core auth endpoint
  await page.route(/\/api\/v1\/customer\/auth\/me/, (route) =>
    route.fulfill({
      status: 200, contentType: 'application/json',
      body: JSON.stringify({ success: true, data: { user: MOCK_CUSTOMER_USER } }),
    }),
  );

  // Safety net: if any request triggers a 401→refresh cycle, let the refresh
  // succeed so the interceptor retries instead of calling triggerAuthModal()
  await page.route(/\/api\/v1\/customer\/auth\/refresh/, (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true }) }),
  );

  // NotificationBadge (CustomerNavbar) fires these when isAuthenticated=true
  await page.route(/\/api\/v1\/customer\/notifications\/unread-count/, (route) =>
    route.fulfill({
      status: 200, contentType: 'application/json',
      body: JSON.stringify({ success: true, data: { count: 0 } }),
    }),
  );
  await page.route(/\/api\/v1\/customer\/notifications/, (route) =>
    route.fulfill({
      status: 200, contentType: 'application/json',
      body: JSON.stringify({ success: true, data: { notifications: [], total: 0, unreadCount: 0 } }),
    }),
  );

  // MobileBottomNav fires this when isAuthenticated=true
  await page.route(/\/api\/v1\/customer\/saved/, (route) =>
    route.fulfill({
      status: 200, contentType: 'application/json',
      body: JSON.stringify({ success: true, data: [] }),
    }),
  );
}

/**
 * Mocks the owner /auth/me endpoint so the React Query useShop hook returns
 * an authenticated owner and doesn't redirect to /login.
 *
 * Also mocks the layout's automatically-fired endpoints (notifications) and
 * provides a safety-net for auth/refresh so that any unmocked 401 doesn't
 * trigger `window.location.replace('/login')` in the apiClient interceptor.
 */
export async function mockOwnerAuth(page: Page) {
  await page.context().addCookies([{
    name:   'owner_access_token',
    value:  'e2e-test-owner-token',
    domain: 'localhost',
    path:   '/',
  }]);

  // Core auth endpoint (useShop / PlanFeatureGate)
  await page.route(/\/api\/v1\/owner\/auth\/me/, (route) =>
    route.fulfill({
      status: 200, contentType: 'application/json',
      body: JSON.stringify({ success: true, data: { user: MOCK_OWNER_USER } }),
    }),
  );

  // Safety net: prevent apiClient interceptor from calling window.location.replace('/login')
  // when any unmocked endpoint returns 401. With refresh returning 200, the interceptor
  // retries the original request; on second 401 it rejects (no redirect, because _retry=true).
  await page.route(/\/api\/v1\/owner\/auth\/refresh/, (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true }) }),
  );

  // Notifications component in DashboardHeader fires this automatically
  await page.route(/\/api\/v1\/owner\/notifications/, (route) =>
    route.fulfill({
      status: 200, contentType: 'application/json',
      body: JSON.stringify({ success: true, data: { notifications: [], total: 0 } }),
    }),
  );

  // ConnectionProvider pings localhost:4000/health on mount. A failure causes
  // queryClient.invalidateQueries() via the retry timer, which sets isFetching=true
  // on the auth query → isShopLoading=true → inventory/order items show loading
  // spinners indefinitely in tests. Mocking health as OK prevents this.
  await page.route(/localhost:4000\/health/, (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'ok' }) }),
  );
}

/**
 * Mocks the admin /auth/me endpoint so the admin app auth hook returns
 * an authenticated admin and doesn't redirect to /login.
 */
export async function mockAdminAuth(page: Page) {
  await page.context().addCookies([{
    name:   'admin_access_token',
    value:  'e2e-test-admin-token',
    domain: 'localhost',
    path:   '/',
  }]);
  await page.route(/\/api\/v1\/admin\/auth\/me/, (route) =>
    route.fulfill({
      status: 200, contentType: 'application/json',
      body: JSON.stringify({ success: true, data: { user: MOCK_ADMIN_USER } }),
    }),
  );
}

// ── Canonical test data ───────────────────────────────────────────────────────

export const SUMMARY = {
  totalRevenue: 120000,
  totalRefunded: 0,
  platformCommission: 2640,
  netRevenue: 117360,
  totalPayouts: 50000,
  pendingPayouts: 10000,
  availableBalance: 57360,
  transactionCount: 60,
  payoutCount: 3,
};

export const BREAKDOWN = {
  cod:       { revenue: 45000, count: 23 },
  jazzcash:  { revenue: 52000, count: 28 },
  easypaisa: { revenue: 23000, count: 9  },
};

export const TRANSACTIONS = [
  { id: 'tx-1', shopId: 'shop-1', orderId: 'ord-aabbcc', provider: 'jazzcash',  amount: 1800, currency: 'PKR', status: 'succeeded', createdAt: '2026-06-01T10:00:00Z', transactionId: 'JZC-001', shop: { profile: { shopName: 'Pizza Palace' } } },
  { id: 'tx-2', shopId: 'shop-1', orderId: 'ord-ddeeff', provider: 'easypaisa', amount: 2200, currency: 'PKR', status: 'succeeded', createdAt: '2026-06-02T11:00:00Z', transactionId: 'EP-001',  shop: { profile: { shopName: 'Pizza Palace' } } },
  { id: 'tx-3', shopId: 'shop-1', orderId: 'ord-112233', provider: 'jazzcash',  amount: 950,  currency: 'PKR', status: 'pending',   createdAt: '2026-06-03T12:00:00Z', transactionId: 'JZC-002', shop: { profile: { shopName: 'Pizza Palace' } } },
];

export const PAYOUTS = [
  {
    id: 'po-1', shopId: 'shop-1', amount: 10000, bankAccountName: 'Ali Khan',
    bankName: 'HBL', bankAccountNumber: 'PK36HABB0012345678901',
    status: 'pending', createdAt: '2026-06-10T09:00:00Z',
    shopName: 'Pizza Palace', shopAvailableBalance: 57360, isOverBalance: false,
    processorRef: null, notes: null,
  },
  {
    id: 'po-2', shopId: 'shop-1', amount: 50000, bankAccountName: 'Ali Khan',
    bankName: 'HBL', bankAccountNumber: 'PK36HABB0012345678901',
    status: 'completed', createdAt: '2026-05-20T09:00:00Z',
    shopName: 'Pizza Palace', shopAvailableBalance: 57360, isOverBalance: false,
    processorRef: 'HBL-TXN-20260520-001', notes: null,
  },
];

export const PAYOUT_HISTORY = PAYOUTS.map(({ shopName, shopAvailableBalance, isOverBalance, ...p }) => p);

// ── Orders mock data ──────────────────────────────────────────────────────────

export const ORDERS = [
  {
    id: 'ord-abc123', shopId: 'shop-1', status: 'new', orderType: 'delivery',
    paymentType: 'cash', totalAmount: 1500, taxAmount: 100, deliveryFee: 150,
    notes: null, tableNumber: null,
    createdAt: '2026-06-14T10:00:00Z', updatedAt: '2026-06-14T10:00:00Z',
    items: [{ id: 'oi-1', menuItemId: 'mi-1', variantId: null, name: 'Pepperoni Pizza', sizeName: null, quantity: 1, unitPrice: 1250, subtotal: 1250, notes: null }],
    customer: { profile: { fullName: 'Ahmed Khan', phone: '0301-1234567', user: { email: 'ahmed@test.com' } } },
    address: { addressLine1: '123 Main Street', addressLine2: null, city: 'Karachi' },
    paymentTransactions: [],
  },
  {
    id: 'ord-def456', shopId: 'shop-1', status: 'preparing', orderType: 'takeaway',
    paymentType: 'jazzcash', totalAmount: 800, taxAmount: 50, deliveryFee: 0,
    notes: null, tableNumber: null,
    createdAt: '2026-06-14T09:30:00Z', updatedAt: '2026-06-14T09:45:00Z',
    items: [{ id: 'oi-2', menuItemId: 'mi-2', variantId: null, name: 'Garlic Bread', sizeName: null, quantity: 2, unitPrice: 350, subtotal: 700, notes: null }],
    customer: { profile: { fullName: 'Sara Ali', phone: '0333-7654321', user: { email: 'sara@test.com' } } },
    address: null,
    paymentTransactions: [{ id: 'txn-j1', provider: 'jazzcash', status: 'succeeded', transactionId: 'JZC-001', amount: 800 }],
  },
];

// ── Menu mock data ────────────────────────────────────────────────────────────

export const CATEGORIES = [
  { id: 'cat-1', shopId: 'shop-1', name: 'Pizzas',     description: 'Our delicious pizzas', imageUrl: null, sortOrder: 1, isActive: true, itemCount: 5, createdAt: '2026-06-01T00:00:00Z', updatedAt: '2026-06-01T00:00:00Z' },
  { id: 'cat-2', shopId: 'shop-1', name: 'Beverages',  description: 'Cold and hot drinks',  imageUrl: null, sortOrder: 2, isActive: true, itemCount: 3, createdAt: '2026-06-01T00:00:00Z', updatedAt: '2026-06-01T00:00:00Z' },
];

export const MENU_ITEMS = [
  { id: 'mi-1', shopId: 'shop-1', categoryId: 'cat-1', name: 'Pepperoni Pizza', description: 'Classic pepperoni', imageUrl: null, hasVariants: false, sellingPrice: 1250, originalPrice: null, basePrice: 1250, displayPrepTime: 15, displayPriority: 1, isActive: true, itemBadge: 'bestseller', trackInventory: true, variants: [], createdAt: '2026-06-01T00:00:00Z', updatedAt: '2026-06-01T00:00:00Z' },
];

// ── Inventory mock data ───────────────────────────────────────────────────────

export const INVENTORY_ITEMS = [
  { id: 'inv-1', shopId: 'shop-1', sku: 'FLOUR-001', name: 'All Purpose Flour',  category: 'dough_flour', unit: 'kg', currentStock: 50, reservedStock: 5, availableStock: 45, reorderPoint: 10, parLevel: 30, costPerUnit: 100,  isActive: true, createdAt: '2026-06-01T00:00:00Z', updatedAt: '2026-06-01T00:00:00Z', lastRestockedAt: '2026-06-10T00:00:00Z' },
  { id: 'inv-2', shopId: 'shop-1', sku: 'CHEESE-001', name: 'Mozzarella Cheese', category: 'dairy',       unit: 'kg', currentStock: 8,  reservedStock: 2, availableStock: 6,  reorderPoint: 5,  parLevel: 15, costPerUnit: 1200, isActive: true, createdAt: '2026-06-01T00:00:00Z', updatedAt: '2026-06-01T00:00:00Z', lastRestockedAt: '2026-06-12T00:00:00Z' },
];

export const INVENTORY_STATS = {
  totalItems: 2, inStock: 2, lowStock: 0, outOfStock: 0, totalStockValue: 14600,
};

export const INVENTORY_MOVEMENTS = [
  { id: 'mov-1', shopId: 'shop-1', itemId: 'inv-1', type: 'purchase', quantity: 20, unitCost: 100, notes: 'Weekly restock', performedBy: null, referenceId: null, referenceType: null, createdAt: '2026-06-10T00:00:00Z' },
];

// ── Recipe mock data ──────────────────────────────────────────────────────────

export const RECIPES = [
  {
    id: 'recipe-1', shopId: 'shop-1', menuItemId: 'mi-1', variantId: null,
    yieldQuantity: 1, prepTimeMinutes: 15, instructions: null, internalNotes: null, isActive: true,
    createdAt: '2026-06-01T00:00:00Z', updatedAt: '2026-06-01T00:00:00Z',
    ingredients: [
      { id: 'ing-1', recipeId: 'recipe-1', inventoryItemId: 'inv-1', quantity: 0.3, unit: 'kg', wastageFactor: 1.05, isCritical: true, sortOrder: 0 },
    ],
  },
];

// ── Route helpers ─────────────────────────────────────────────────────────────

type ApiMock = { path: string | RegExp; key?: string; body: unknown; status?: number };

export async function mockOwnerApis(page: Page, overrides: Partial<Record<string, unknown>> = {}) {
  const defaults: ApiMock[] = [
    { path: /\/owner\/payments\/summary/,           key: '/owner/payments/summary',           body: { success: true, data: SUMMARY } },
    { path: /\/owner\/payments\/revenue-breakdown/, key: '/owner/payments/revenue-breakdown', body: { success: true, data: BREAKDOWN } },
    {
      path: /\/owner\/payments\/transactions/,      key: '/owner/payments/transactions',
      body: { success: true, data: TRANSACTIONS, meta: { total: 3, limit: 15, offset: 0 } },
    },
    {
      path: /\/owner\/payments\/payouts/,           key: '/owner/payments/payouts',
      body: { success: true, data: PAYOUT_HISTORY, meta: { total: 2, limit: 15, offset: 0 } },
    },
  ];

  for (const mock of defaults) {
    await page.route(mock.path, (route: Route) =>
      route.fulfill({
        status: mock.status ?? 200,
        contentType: 'application/json',
        body: JSON.stringify(overrides[mock.key ?? String(mock.path)] ?? mock.body),
      }),
    );
  }
}

export async function mockAdminApis(page: Page, overrides: Record<string, unknown> = {}) {
  const defaults: ApiMock[] = [
    {
      path: /\/admin\/payments\/payouts\/dashboard/,
      body: { success: true, data: PAYOUTS, meta: { total: 2, limit: 15, offset: 0 } },
    },
    {
      path: /\/admin\/payments\/transactions/,
      body: { success: true, data: TRANSACTIONS, meta: { total: 3, limit: 15, offset: 0 } },
    },
    // Prevent ECONNREFUSED proxy errors for endpoints the admin layout always fetches
    {
      path: /\/api\/v1\/admin\/profile/,
      body: { success: true, data: { id: 'admin-1', fullName: 'Test Admin', email: 'admin@test.com', role: 'admin' } },
    },
    {
      path: /\/api\/v1\/admin\/notifications/,
      body: { success: true, data: [], meta: { total: 0, unread: 0 } },
    },
  ];

  for (const mock of defaults) {
    await page.route(mock.path, (route: Route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(overrides[String(mock.path)] ?? mock.body),
      }),
    );
  }
}

export async function mockOrdersApi(page: Page) {
  await page.route(/\/api\/v1\/orders/, (route: Route) =>
    route.fulfill({
      status: 200, contentType: 'application/json',
      body: JSON.stringify({ data: { orders: ORDERS } }),
    }),
  );
}

export async function mockCategoriesApi(page: Page) {
  await page.route(/\/api\/v1\/categories/, (route: Route) =>
    route.fulfill({
      status: 200, contentType: 'application/json',
      body: JSON.stringify({ data: { items: CATEGORIES } }),
    }),
  );
}

export async function mockInventoryApis(page: Page) {
  // Register stats/movements BEFORE items so their more-specific paths don't
  // accidentally fall through to a broader /inventory/items handler.
  await page.route(/\/api\/v1\/inventory\/stats/, (route: Route) =>
    route.fulfill({
      status: 200, contentType: 'application/json',
      body: JSON.stringify({ data: INVENTORY_STATS }),
    }),
  );
  await page.route(/\/api\/v1\/inventory\/movements/, (route: Route) =>
    route.fulfill({
      status: 200, contentType: 'application/json',
      body: JSON.stringify({ data: INVENTORY_MOVEMENTS }),
    }),
  );
  await page.route(/\/api\/v1\/inventory\/items/, (route: Route) =>
    route.fulfill({
      status: 200, contentType: 'application/json',
      body: JSON.stringify({ data: { items: INVENTORY_ITEMS, nextCursor: null } }),
    }),
  );
}

export async function mockRecipeApis(page: Page) {
  await page.route(/\/api\/v1\/inventory\/recipes/, (route: Route) =>
    route.fulfill({
      status: 200, contentType: 'application/json',
      body: JSON.stringify({ data: RECIPES }),
    }),
  );
  await page.route(/\/api\/v1\/inventory\/modifiers/, (route: Route) =>
    route.fulfill({
      status: 200, contentType: 'application/json',
      body: JSON.stringify({ data: [] }),
    }),
  );
  await page.route(/\/api\/v1\/inventory\/items/, (route: Route) =>
    route.fulfill({
      status: 200, contentType: 'application/json',
      body: JSON.stringify({ data: { items: INVENTORY_ITEMS, nextCursor: null } }),
    }),
  );
  await page.route(/\/api\/v1\/menu-items/, (route: Route) =>
    route.fulfill({
      status: 200, contentType: 'application/json',
      body: JSON.stringify({ data: { items: MENU_ITEMS } }),
    }),
  );
}

export async function mockPostSuccess(page: Page, urlPattern: string | RegExp, responseData: unknown = {}) {
  await page.route(urlPattern, (route: Route) => {
    if (route.request().method() === 'POST') {
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: responseData }) });
    }
    return route.continue();
  });
}

export async function mockPostError(page: Page, urlPattern: string | RegExp, message: string, status = 400) {
  await page.route(urlPattern, (route: Route) => {
    if (route.request().method() === 'POST') {
      return route.fulfill({ status, contentType: 'application/json', body: JSON.stringify({ success: false, error: { message } }) });
    }
    return route.continue();
  });
}
