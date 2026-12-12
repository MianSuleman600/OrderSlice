import { expect, test } from '@playwright/test';

test('a selected delivery town filters shops even when the phone is abroad', async ({ page, context }) => {
  await page.addInitScript(() => sessionStorage.setItem('orderslice-customer-splash-seen-v4', 'true'));
  const districtId = '6b5adf30-8524-4fe3-8c23-e153421c20e2';
  const townId = '2b92bbb9-ed67-4940-8928-71f742128b3a';
  await context.setGeolocation({ latitude: 25.2048, longitude: 55.2708 });
  await context.grantPermissions(['geolocation']);
  await page.route(/\/api\/v1\/.*\/auth\/me(?:\?|$)/, route => route.fulfill({ status: 401, json: {} }));
  await page.route(/\/api\/v1\/customer\/zones(?:\?|$)/, route => route.fulfill({ json: { data: { zones: [{
    id: districtId, name: 'Faisalabad', nameUr: 'فیصل آباد', slug: 'faisalabad', level: 'DISTRICT', parentId: null,
    centerLat: 31.42, centerLng: 73.08, children: [{
      id: townId, name: 'Aminpur Bangla', nameUr: 'امین پور بنگلہ', slug: 'aminpur-bangla', level: 'TOWN', parentId: districtId,
      centerLat: 31.4584, centerLng: 72.9635, children: [],
    }],
  }] } } }));
  const requests: URL[] = [];
  await page.route(/\/api\/v1\/customer\/shops\?/, route => {
    const url = new URL(route.request().url());
    requests.push(url);
    const scoped = url.searchParams.has('zoneId') || url.searchParams.has('lat');
    const offset = Number(url.searchParams.get('offset'));
    const shopName = offset === 0 ? 'City Pizza' : 'Garden Grill';
    const shops = scoped ? [] : [{ id: `shop-${offset}`, isAcceptingOrders: offset === 0,
      profile: { shopName, avgRating: 4, totalReviews: 2 }, settings: { deliveryFee: 0, avgPrepTimeMins: 20 } }];
    return route.fulfill({ json: { data: { shops, pagination: { limit: 1, offset, total: scoped ? 0 : 2 } } } });
  });

  await page.goto('/');
  const picker = page.getByRole('dialog', { name: /Deliver to/ });
  await expect(page.getByRole('heading', { name: 'All Restaurants' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'City Pizza' })).toBeVisible();
  await expect(page.getByText('Free delivery', { exact: true })).toHaveCount(0);
  await expect(page.getByText('20 min prep', { exact: true })).toBeVisible();
  await expect(picker).toBeHidden();
  expect(requests[0].searchParams.has('zoneId')).toBe(false);
  await page.getByRole('button', { name: 'Load more restaurants' }).click();
  await expect(page.getByRole('heading', { name: 'Garden Grill' })).toBeVisible();
  await page.getByRole('button', { name: /Set delivery location/ }).click();
  await picker.getByLabel('District').selectOption(districtId);
  await picker.getByLabel('Town').selectOption(townId);
  await picker.getByRole('button', { name: 'Deliver to Aminpur Bangla' }).click();
  await expect(page.getByText('No restaurants are available in this area yet.')).toBeVisible();
  expect(requests.some(url => url.searchParams.get('zoneId') === townId)).toBe(true);
  expect(requests.some(url => url.searchParams.has('lat') || url.searchParams.has('lng'))).toBe(false);

  requests.length = 0;
  await page.reload();
  await expect.poll(() => requests.some(url => url.searchParams.get('zoneId') === townId)).toBe(true);
  await expect(picker).not.toBeVisible();
});

test.describe('manual GPS lookup', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => sessionStorage.setItem('orderslice-customer-splash-seen-v4', 'true'));
    await page.route(/\/api\/v1\/.*\/auth\/me(?:\?|$)/, route => route.fulfill({ status: 401, json: {} }));
    await page.route(/\/api\/v1\/customer\/zones(?:\?|$)/, route => route.fulfill({ json: { data: { zones: [] } } }));
    await page.route(/\/api\/v1\/customer\/shops\?/, route => route.fulfill({
      json: { data: { shops: [], pagination: { limit: 20, offset: 0, total: 0 } } },
    }));
  });

  test('uses a confirmed GPS pin when delivery areas are empty', async ({ page, context }) => {
    await context.grantPermissions(['geolocation']);
    await context.setGeolocation({ latitude: 31.4584, longitude: 72.9635 });
    await page.goto('/');
    await page.getByRole('button', { name: /Set delivery location/ }).click();
    const picker = page.getByRole('dialog', { name: /Deliver to/ });
    await expect(picker.getByText(/Delivery areas are not available yet/)).toBeVisible();
    await picker.getByRole('button', { name: 'Use my current location', exact: true }).click();
    const confirm = picker.getByRole('button', { name: 'Yes, use my current location' });
    await expect(confirm).toBeVisible();
    const pinRequest = page.waitForRequest(request => {
      const url = new URL(request.url());
      return url.pathname.endsWith('/customer/shops') &&
        url.searchParams.get('lat') === '31.4584' && url.searchParams.get('lng') === '72.9635';
    });
    await confirm.click();
    await pinRequest;
    await expect(picker).not.toBeVisible();
  });

  test('recovers when the browser never answers and ignores a late result', async ({ page }) => {
    await page.clock.install();
    await page.addInitScript(() => {
      const fixes: PositionCallback[] = [];
      Object.assign(window, { fixes });
      navigator.geolocation.getCurrentPosition = success => { fixes.push(success); };
    });
    await page.goto('/');
    await page.getByRole('button', { name: /Set delivery location/ }).click();
    const picker = page.getByRole('dialog', { name: /Deliver to/ });
    const locate = picker.getByRole('button', { name: 'Use my current location', exact: true });
    await locate.click();
    await expect(picker.getByText('Allow location access if your browser asks.')).toBeVisible();
    await page.clock.fastForward(15_001);
    await expect(picker.getByText(/Location lookup timed out/)).toBeVisible();
    await expect(locate).toBeEnabled();

    await page.evaluate(() => {
      const { fixes } = window as Window & { fixes: PositionCallback[] };
      fixes[0]({ coords: { latitude: 31.4584, longitude: 72.9635 } } as GeolocationPosition);
    });
    await expect(picker.getByRole('button', { name: 'Yes, use my current location' })).toHaveCount(0);
    await locate.click();
    await expect(picker.getByRole('button', { name: 'Finding your location…' })).toBeDisabled();
  });
});
