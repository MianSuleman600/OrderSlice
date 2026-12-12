import { expect, test } from '@playwright/test';
import { mockCustomerAuth } from '../../helpers/mock-api';

test('checks the current address, supports pickup, and opens the cart at current prices', async ({ page }) => {
  await mockCustomerAuth(page);
  const shop = { id: 'shop-1', isAcceptingOrders: true, profile: { shopName: 'Pizza Kitchen', slug: 'pizza-kitchen' }, settings: { enabledPaymentMethods: ['cash'] } };
  const line = { id: 'line-1', name: 'Margherita Pizza', quantity: 1, unitPrice: '850', subtotal: '850', variantId: null };
  const order = { id: 'order-1', shopId: shop.id, status: 'delivered', orderType: 'delivery', addressId: 'old-address', totalAmount: '850', items: [line], shop };
  const address = { id: 'current-address', isDefault: true, label: 'Work', addressLine1: '12 Test Street', city: 'Faisalabad', latitude: 31.45, longitude: 72.96 };
  await page.route('**/api/v1/customer/addresses', route => route.fulfill({ json: { data: { addresses: [address] } } }));
  await page.route('**/api/v1/customer/zones', route => route.fulfill({ json: { data: { zones: [] } } }));
  await page.route('**/api/v1/customer/orders/order-1', route => route.fulfill({ json: { data: { order } } }));
  await page.route('**/api/v1/customer/orders/order-1/comments', route => route.fulfill({ json: { data: { comments: [] } } }));
  await page.route('**/api/v1/customer/loyalty/**', route => route.fulfill({ json: { data: { points: 0 } } }));
  let added = false;
  await page.route('**/api/v1/customer/cart', route => route.fulfill({ json: { data: { cart: added ? {
    id: 'cart-1', shopId: shop.id, shop, items: [{ ...line, unitPrice: '990' }],
  } : null } } }));
  await page.route('**/api/v1/customer/orders/order-1/reorder', route => {
    const input = route.request().postDataJSON();
    if (input.fulfillment === 'delivery') {
      expect(input.addressId).toBe(address.id);
      return route.fulfill({ status: 400, json: { error: { code: 'OUT_OF_DELIVERY_AREA', message: 'This address is outside the delivery area.' } } });
    }
    expect(input).toEqual({ fulfillment: 'takeaway' });
    added = true;
    return route.fulfill({ json: { data: { unavailable: [] } } });
  });

  await page.goto('/orders/order-1#reorder');
  const panel = page.locator('#reorder');
  await expect(panel.getByText('Work · 12 Test Street, Faisalabad')).toBeVisible();
  await panel.getByRole('button', { name: 'Add items to cart' }).click();
  await expect(panel.getByRole('alert')).toContainText('outside the delivery area');
  await panel.getByLabel('Order type').selectOption('takeaway');
  await panel.getByRole('button', { name: 'Add items to cart' }).click();
  await expect(page).toHaveURL(/\/cart\?fulfillment=takeaway$/);
  await expect(page.getByText('Rs. 990 each')).toBeVisible();
  await page.getByRole('button', { name: 'Proceed to Checkout' }).click();
  await expect(page.getByText('Pick up from the shop')).toBeVisible();
  await expect(page.getByText('Delivery Address', { exact: true })).toHaveCount(0);
});
