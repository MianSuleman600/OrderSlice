"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { authService } from "@/src/features/auth/services/authService";

type PollState = "checking" | "timeout" | "error";

const POLL_INTERVAL_MS = 2000;
const TIMEOUT_MS = 30000;

export default function OnboardingPendingPage() {
  const router = useRouter();

  const [state, setState] = useState<PollState>("checking");
  const [attempts, setAttempts] = useState(0);

  const startedAtRef = useRef<number>(0);

  const checkShopLink = useCallback(async () => {
    try {
      const user = await authService.getMe();

      if (!user) {
        router.replace("/login");
        return true;
      }

      // if shop exists → go to dashboard
      if (user.shopId) {
        router.replace("/dashboard");
        return true;
      }

      return false;
    } catch (err: unknown) {
      const status = (err as { response?: { status?: number } }).response?.status ?? 0;

      if (status === 401) {
        router.replace("/login");
        return true;
      }

      throw err;
    }
  }, [router]);

  useEffect(() => {
    if (state !== "checking") return;

    if (!startedAtRef.current) {
      startedAtRef.current = Date.now();
    }

    let cancelled = false;
    let timeoutId: ReturnType<typeof setTimeout> | undefined;

    const run = async () => {
      try {
        const done = await checkShopLink();

        if (cancelled || done) return;

        const elapsed = Date.now() - startedAtRef.current;

        if (elapsed >= TIMEOUT_MS) {
          setState("timeout");
          return;
        }

        setAttempts((v) => v + 1);

        timeoutId = setTimeout(run, POLL_INTERVAL_MS);
      } catch {
        if (!cancelled) {
          setState("error");
        }
      }
    };

    run();

    return () => {
      cancelled = true;

      if (timeoutId) {
        clearTimeout(timeoutId);
      }
    };
  }, [checkShopLink, state]);

  return (
    <main className="min-h-dvh flex items-center justify-center px-5 py-16 bg-tertiary">
      <section className="w-full max-w-xl rounded-2xl border border-border bg-card p-8 sm:p-10 shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary mb-3">
          Account Setup
        </p>

        {state === "checking" ? (
          <>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-foreground mb-3">
              Setting up your dashboard access...
            </h1>

            <p className="text-sm sm:text-base text-muted-foreground leading-relaxed mb-6">
              Your email is verified. We are waiting for account provisioning to
              finish. This page checks automatically every 2 seconds.
            </p>

            <p className="text-xs text-muted-foreground">
              Checks completed: {attempts}
            </p>
          </>
        ) : (
          <>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-foreground mb-3">
              We could not finish setup automatically.
            </h1>

            <p className="text-sm sm:text-base text-muted-foreground leading-relaxed mb-6">
              {state === "timeout"
                ? "Provisioning did not complete within 30 seconds."
                : "A temporary error occurred while checking your account status."}{" "}
              Please contact support or retry.
            </p>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  startedAtRef.current = Date.now();
                  setAttempts(0);
                  setState("checking");
                }}
                className="inline-flex h-10 items-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground"
              >
                Retry Setup
              </button>

              <Link
                href="/login"
                className="inline-flex h-10 items-center rounded-lg border border-border px-4 text-sm font-semibold text-foreground"
              >
                Back to Login
              </Link>
            </div>
          </>
        )}
      </section>
    </main>
  );
}

