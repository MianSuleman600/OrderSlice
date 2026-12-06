# Phase 3 report

## Done

- The customer sign-in dialog offers guest checkout using a name and Pakistani mobile number. A server-generated session belongs to that browser and a separate guest account. A phone number by itself never retrieves another guest's orders or an existing registered account.
- The backend stores a digest of the session token, expires guest sessions after 30 days, and revokes the token at logout. The phone proof interface has an unverified launch implementation and can accept a real provider later. Email and Google sign-in remain available under their existing configuration.
- First customer orders require shop confirmation and skip auto-accept. The order board and details display “Call to confirm,” along with the buyer and a different recipient number when available. The existing shop status flow remains the way to accept an order.
- For cash deliveries, checkout stores the normalized buyer number on the order, limits it to one active delivery across accounts, and blocks cash delivery after two cancellations by default. Shop staff can cancel a dispatched cash delivery as a no-show through order details. A no-show is included once in the cancellation limit. Rejected and completed orders release the active slot. Online payment and dine-in remain outside the cash delivery restriction.
- Guest sign-in uses an IP limit. Order creation uses the existing customer limit plus an IP limit. Postgres enforces active COD uniqueness independently of the app check.

## Migration and dependencies

- `20261205201000_guest_checkout_cod_guard` adds a protected guest session table, nullable order phone snapshots, first-order and no-show flags, and a partial unique index for active COD orders. Apply it after the Phase 2 migration. Historical orders lack reliable submission-time phone snapshots, so they are outside the new phone counters.
- No new dependency, SMS service, or paid OTP provider. Production migration and deployment have not been run.

## Verification

- Regression tests cover guest isolation, token digests, expiry and revocation, role isolation, the cross-account COD limit, first-order detection, and the cancellation limit.
- The disposable PostgreSQL check passed the additive migration, RLS, and enforcement of one active cash delivery per snapshotted number.
- Backend tests passed (259). The backend and shop dashboard builds passed. Backend lint has no ESLint configuration. Customer lint reports existing repository issues, while the new guest form passed focused lint.
- The customer build and 24 Chrome browser tests passed. The stricter COD browser test also confirmed that checkout sends the buyer phone in the order request.

## Manual checks

1. Start guest checkout with a name and `03XXXXXXXXX`. Confirm no OTP step appears. Place a delivery order and view it from the same browser.
2. Start another guest session in a separate browser using the same number. Confirm it cannot see the first guest's order and cannot place a second active cash delivery.
3. Check the first order in the shop dashboard. Confirm the call badge appears and auto-accept leaves the order new. Accept it, dispatch it and mark it as a no-show. After a second cancelled delivery, check that another cash delivery is blocked while an available online payment method can still be selected.

## Owner decisions

- Guest checkout intentionally verifies no phone ownership. A person can submit someone else's number and affect its COD eligibility. The shop confirmation call is the launch verification step. Returning to guest order history requires the same browser cookie.
