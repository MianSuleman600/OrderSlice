import { describe, expect, it, vi } from "vitest";
import { getRenewalFollowUp } from "../../features/billing/billing-renewals.service.js";

vi.mock("../../config/prisma.js", () => ({ prisma: {} }));

const now = new Date("2026-12-14T12:00:00Z");
const account = { startedAt: new Date("2026-11-20T12:00:00Z"), trialEndsAt: null, stopAt: null };
const pricing = {
  current: { effectiveAt: account.startedAt, monthlyFeePaisa: 139_900 },
  scheduled: { effectiveAt: new Date("2026-12-17T19:00:00Z"), monthlyFeePaisa: 149_900 },
};

describe("Hybrid renewal follow-up", () => {
  it("applies scheduled rates at the renewal date and subtracts available credit", () => {
    const trialEndsAt = new Date("2026-12-21T12:00:00Z");
    expect(getRenewalFollowUp({ ...account, trialEndsAt }, null, 50_000, pricing, now)).toMatchObject({
      dueAt: trialEndsAt, status: "trial", availableCreditPaisa: 50_000, paymentNeededPaisa: 99_900,
      trialEnding: true, paymentNeeded: true, orderingPaused: false,
    });
    expect(getRenewalFollowUp({ ...account, trialEndsAt: new Date(trialEndsAt.getTime() + 1) }, null, 50_000, pricing, now)).toBeNull();
  });

  it("keeps prepaid trials visible without requesting payment", () => {
    const trialEndsAt = new Date("2026-12-16T12:00:00Z");
    expect(getRenewalFollowUp({ ...account, trialEndsAt }, null, 139_900, pricing, now)).toMatchObject({
      trialEnding: true, paymentNeeded: false, orderingPaused: false, paymentNeededPaisa: 0,
    });
  });

  it("shows a billing pause at expiry only when the shop cannot fund its next cycle", () => {
    const cycle = { endsAt: now };
    expect(getRenewalFollowUp(account, cycle, 139_900, pricing, now)).toBeNull();
    expect(getRenewalFollowUp(account, cycle, -825, pricing, now)).toMatchObject({
      dueAt: now, status: "awaiting_payment", paymentNeeded: true, orderingPaused: true,
      availableCreditPaisa: 0, paymentNeededPaisa: 140_725,
    });
  });

  it("shows deliberately stopped shops without asking for a renewal payment", () => {
    expect(getRenewalFollowUp({ ...account, stopAt: now }, null, 0, pricing, now)).toMatchObject({
      status: "stopped", orderingPaused: true, paymentNeeded: false, paymentNeededPaisa: null,
    });
    const stopAt = new Date("2026-12-16T12:00:00Z");
    expect(getRenewalFollowUp({ ...account, stopAt }, { endsAt: stopAt }, 0, pricing, now)).toBeNull();
  });
});
