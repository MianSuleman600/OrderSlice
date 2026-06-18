/**
 * OrderSlice — k6 Load Test
 *
 * Non-functional test: API performance under concurrent users.
 *
 * Run:
 *   k6 run tests/performance/api-load.js
 *
 * With output summary:
 *   k6 run --summary-trend-stats="avg,p(90),p(95),p(99),max" tests/performance/api-load.js
 *
 * Scenarios:
 *   1. Browse shops      — GET /api/v1/customer/shops          (public, no auth)
 *   2. View single shop  — GET /api/v1/customer/shops/:slug    (public, no auth)
 *   3. Place order       — POST /api/v1/customer/orders        (simulated, auth header)
 *
 * Thresholds (pass/fail criteria for report):
 *   - 95th percentile response time < 500ms
 *   - Error rate < 1%
 *   - All checks must pass > 99%
 */

import http  from 'k6/http';
import { check, sleep, group } from 'k6';
import { Rate, Trend } from 'k6/metrics';

// ── Config ────────────────────────────────────────────────────────────────────

const BASE_URL = __ENV.BASE_URL || 'http://localhost:3000';

// Custom metrics
const errorRate      = new Rate('error_rate');
const shopListTrend  = new Trend('shop_list_duration');
const shopDetailTrend = new Trend('shop_detail_duration');
const orderTrend     = new Trend('order_create_duration');

// ── Load profile ──────────────────────────────────────────────────────────────

export const options = {
  scenarios: {
    // Ramp up to 50 concurrent users over 30s, hold for 1 min, ramp down
    load_test: {
      executor:        'ramping-vus',
      startVUs:        0,
      stages: [
        { duration: '30s', target: 20 },  // ramp-up
        { duration: '1m',  target: 50 },  // sustained load
        { duration: '20s', target: 0  },  // ramp-down
      ],
    },

    // Spike test: sudden burst of 100 users for 10 seconds
    spike_test: {
      executor:  'constant-vus',
      vus:       100,
      duration:  '10s',
      startTime: '2m',     // starts after main load test
    },
  },

  thresholds: {
    // Core SLA: 95th percentile under 500ms
    'http_req_duration':        ['p(95)<500', 'p(99)<1000'],

    // Custom per-endpoint thresholds
    'shop_list_duration':       ['p(95)<300'],
    'shop_detail_duration':     ['p(95)<300'],
    'order_create_duration':    ['p(95)<800'],

    // Error rate < 1%
    'error_rate':               ['rate<0.01'],

    // HTTP errors < 1%
    'http_req_failed':          ['rate<0.01'],

    // Checks pass > 99%
    'checks':                   ['rate>0.99'],
  },
};

// ── Test data ─────────────────────────────────────────────────────────────────

// Realistic shop slugs (adjust to match your seed data)
const SHOP_SLUGS = ['pizza-palace', 'burger-barn', 'spice-garden'];

// Simulated auth token — in real tests, obtain via login and share across VUs
// For load testing purposes, any Bearer token header structure is valid
const MOCK_TOKEN  = 'load-test-token';

const ORDER_PAYLOAD = JSON.stringify({
  shopId:      'shop-load-test',
  paymentType: 'cash',
  deliveryAddress: {
    street:   'Test Street 1',
    city:     'Karachi',
    area:     'DHA Phase 6',
  },
  items: [
    { menuItemId: 'item-load-test', quantity: 1 },
  ],
  notes: 'k6 load test order — ignore',
});

const JSON_HEADERS = {
  'Content-Type': 'application/json',
  'Accept':       'application/json',
};

const AUTH_HEADERS = {
  ...JSON_HEADERS,
  'Authorization': `Bearer ${MOCK_TOKEN}`,
};

// ── Virtual User script ───────────────────────────────────────────────────────

export default function () {
  const slug = SHOP_SLUGS[Math.floor(Math.random() * SHOP_SLUGS.length)];

  // ── 1. Browse shops list ────────────────────────────────────────────────────
  group('Browse Shops', () => {
    const res = http.get(`${BASE_URL}/api/v1/customer/shops`, { headers: JSON_HEADERS });

    shopListTrend.add(res.timings.duration);

    const ok = check(res, {
      'shops list: status 200': (r) => r.status === 200,
      'shops list: has data':   (r) => {
        try {
          const body = JSON.parse(r.body);
          return body.success === true;
        } catch { return false; }
      },
      'shops list: < 500ms':    (r) => r.timings.duration < 500,
    });

    errorRate.add(!ok);
    sleep(0.5 + Math.random());
  });

  // ── 2. View single shop ─────────────────────────────────────────────────────
  group('Shop Detail', () => {
    const res = http.get(`${BASE_URL}/api/v1/customer/shops/${slug}`, { headers: JSON_HEADERS });

    shopDetailTrend.add(res.timings.duration);

    // 200 (found) or 404 (slug not in test DB) are both acceptable
    const ok = check(res, {
      'shop detail: valid status': (r) => r.status === 200 || r.status === 404,
      'shop detail: < 500ms':     (r) => r.timings.duration < 500,
    });

    errorRate.add(!ok);
    sleep(1 + Math.random());
  });

  // ── 3. Attempt order placement (auth required — will 401 in load test) ──────
  // This tests that the auth middleware handles load without crashing or leaking.
  group('Order Placement (auth gate)', () => {
    const res = http.post(
      `${BASE_URL}/api/v1/customer/orders`,
      ORDER_PAYLOAD,
      { headers: AUTH_HEADERS },
    );

    orderTrend.add(res.timings.duration);

    // Acceptable: 401 (invalid token), 201 (if real token), 400 (validation)
    const ok = check(res, {
      'order: auth gate responds':    (r) => [201, 400, 401, 422].includes(r.status),
      'order: not 5xx error':         (r) => r.status < 500,
      'order: response < 800ms':      (r) => r.timings.duration < 800,
    });

    errorRate.add(!ok);
    sleep(0.5);
  });
}

// ── Summary handler ───────────────────────────────────────────────────────────

export function handleSummary(data) {
  const p95 = data.metrics?.http_req_duration?.values?.['p(95)'] ?? 0;
  const p99 = data.metrics?.http_req_duration?.values?.['p(99)'] ?? 0;
  const rps  = data.metrics?.http_reqs?.values?.rate ?? 0;
  const errR = data.metrics?.http_req_failed?.values?.rate ?? 0;

  const report = {
    title:    'OrderSlice API Load Test',
    date:     new Date().toISOString(),
    summary: {
      requests_per_second:     rps.toFixed(2),
      p95_response_ms:         p95.toFixed(0),
      p99_response_ms:         p99.toFixed(0),
      error_rate_pct:          (errR * 100).toFixed(2),
      thresholds_passed:       data.metrics?.http_req_duration?.thresholds?.['p(95)<500']?.ok ?? false,
    },
    // Academic report note: paste this table into Section 5 (Non-Functional Testing)
    for_report: `
| Metric                   | Value          | Threshold |
|--------------------------|----------------|-----------|
| Requests/sec             | ${rps.toFixed(2)} RPS    | —         |
| 95th pct response time   | ${p95.toFixed(0)} ms          | < 500ms   |
| 99th pct response time   | ${p99.toFixed(0)} ms          | < 1000ms  |
| Error rate               | ${(errR * 100).toFixed(2)}%          | < 1%      |
`,
  };

  return {
    stdout: JSON.stringify(report, null, 2),
    'tests/performance/last-run.json': JSON.stringify(report, null, 2),
  };
}
