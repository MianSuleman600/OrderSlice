import { expect, test, type Page, type WebSocketRoute } from '@playwright/test';
import { mockCustomerAuth } from '../../helpers/mock-api';

const item = (id: number, title: string, read = false) => ({
  id: `00000000-0000-4000-8000-${id.toString().padStart(12, '0')}`,
  title, message: 'Example order status', type: 'info', imageUrl: null, deepLink: '/support',
  readAt: read ? '2026-06-01T12:00:00Z' : null, createdAt: '2026-06-01T12:00:00Z', shopName: null, shopLogoUrl: null,
});

async function prepare(page: Page) {
  await mockCustomerAuth(page);
  await page.route('**/api/v1/customer/addresses', route => route.fulfill({ json: { data: { addresses: [] } } }));
  await page.route('**/api/v1/customer/zones', route => route.fulfill({ json: { data: { zones: [] } } }));
  await page.route('**/api/v1/customer/cart', route => route.fulfill({ json: { data: { cart: null } } }));
}

test('one live event shows one unread and a linked row sends one read request', async ({ page }) => {
  await prepare(page);
  let socket: WebSocketRoute | undefined;
  await page.routeWebSocket(/\/socket\.io\/.*transport=websocket/, connection => {
    connection.onMessage(message => {
      if (typeof message === 'string' && message.startsWith('40')) {
        socket = connection;
        connection.send('40' + JSON.stringify({ sid: 'test-sid' }));
      }
    });
    connection.send('0' + JSON.stringify({ sid: 'test-engine', upgrades: [], pingInterval: 25000, pingTimeout: 15000, maxPayload: 1000000 }));
  });
  const incoming = item(1, 'Preparing order');
  let items: ReturnType<typeof item>[] = [];
  let reads = 0;
  await page.route(/\/api\/v1\/customer\/notifications\?/, route => route.fulfill({
    json: { data: { notifications: items, total: items.length, unreadCount: items.filter(n => !n.readAt).length } },
  }));
  await page.route('**/api/v1/customer/notifications/unread-count', route => route.fulfill({ json: { data: { count: items.filter(n => !n.readAt).length } } }));
  await page.route(`**/api/v1/customer/notifications/${incoming.id}/read`, route => {
    reads++;
    items = [{ ...incoming, readAt: '2026-06-01T12:00:00Z' }];
    return route.fulfill({ json: { success: true } });
  });

  await page.goto('/notifications');
  await expect(page.getByText('No notifications yet')).toBeVisible();
  await expect.poll(() => Boolean(socket)).toBe(true);
  items = [incoming];
  socket?.send('42' + JSON.stringify(['notification:new', { notification: incoming }]));
  await expect(page.getByRole('button', { name: 'Notifications', exact: true })).toHaveText('1');
  const row = page.getByRole('link', { name: /Preparing order/ });
  await expect(row).toBeVisible();
  await expect(row.getByRole('button')).toHaveCount(0);
  await row.click();
  await expect(page).toHaveURL(/\/support$/);
  await expect(page.getByRole('button', { name: 'Notifications', exact: true })).toHaveText('');
  expect(reads).toBe(1);
});

test('loads older notifications and filters unread items beyond the first page', async ({ page }) => {
  await prepare(page);
  const items = [...Array.from({ length: 30 }, (_, index) => item(index + 1, `Read update ${index + 1}`, true)), item(31, 'Older unread update')];
  let failInitial = true;
  await page.route(/\/api\/v1\/customer\/notifications\?/, route => {
    const params = new URL(route.request().url()).searchParams;
    const limit = Number(params.get('limit'));
    const offset = Number(params.get('offset'));
    if (failInitial && limit === 30) return route.fulfill({ status: 503, json: {} });
    const results = params.get('unread') === 'true' ? items.filter(n => !n.readAt) : items;
    return route.fulfill({ json: { data: { notifications: results.slice(offset, offset + limit), total: results.length, unreadCount: 1 } } });
  });
  await page.route('**/api/v1/customer/notifications/unread-count', route => route.fulfill({ json: { data: { count: 1 } } }));
  await page.goto('/notifications');
  const error = page.getByRole('alert').filter({ hasText: 'Could not load notifications' });
  await expect(error).toBeVisible();
  failInitial = false;
  await error.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('link', { name: /Read update 30/ })).toBeVisible();
  await page.getByRole('button', { name: 'Load more notifications' }).click();
  await expect(page.getByRole('link', { name: /Older unread update/ })).toBeVisible();
  await page.getByRole('button', { name: /Unread/ }).click();
  await expect(page.getByRole('link', { name: /Older unread update/ })).toBeVisible();
  await expect(page.getByRole('link', { name: /Read update 30/ })).toHaveCount(0);
});

test('unregisters this browser before signing out', async ({ page }) => {
  await prepare(page);
  await page.addInitScript(() => localStorage.setItem('orderslice-notification-device-token', 'mock-device-token'));
  const requests: string[] = [];
  await page.route('**/api/v1/customer/notifications/unregister-token', route => {
    expect(route.request().postDataJSON()).toEqual({ token: 'mock-device-token' });
    requests.push('unregister');
    return route.fulfill({ json: { success: true } });
  });
  await page.route('**/api/v1/customer/auth/logout?*', route => {
    requests.push('logout');
    return route.fulfill({ json: { success: true } });
  });
  await page.goto('/support');
  await page.getByRole('button', { name: 'Account menu' }).click();
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await expect.poll(() => requests).toEqual(['unregister', 'logout']);
});
