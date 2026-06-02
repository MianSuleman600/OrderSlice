"use client";

import { useState } from "react";
import { CheckCircle2, ArrowRight, Phone } from "lucide-react";
import {
  createLeadSchema,
  type CreateLeadRequest,
} from "@/src/features/leads/schemas/leadSchemas";
import { useLanguage } from '@/src/lib/i18n/LanguageContext';
import { usePlans } from '@/src/features/payments/hooks/useSubscription';

type FormState = "idle" | "submitting" | "success" | "error";

const INCLUDED = [
  "how.highlight1",
  "how.highlight2",
  "how.highlight3",
  "profit.benefit3",
  "profit.benefit4",
];

export default function LandingEarlyAccess() {
  const { t } = useLanguage();
  const { data: plans } = usePlans();
  const [form, setForm] = useState<CreateLeadRequest & { planId?: string }>({
    name: "",
    shopName: "",
    phone: "",
    email: "",
    planId: "",
  });
  const [state, setState] = useState<FormState>("idle");
  const [errorMessage, setErrorMessage] = useState("");
  const [showPlanError, setShowPlanError] = useState(false);

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  }

  function handlePlanSelect(planId: string) {
    setForm((prev) => ({ ...prev, planId }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setState("submitting");
    setErrorMessage("");
    setShowPlanError(false);

    const parsed = createLeadSchema.safeParse(form);
    if (!parsed.success) {
      setState("error");
      const issue = parsed.error.issues[0];
      setErrorMessage(issue?.message || "Please check the form fields.");
      if (issue?.path?.includes("planId")) setShowPlanError(true);
      return;
    }

    try {
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const payload = (await res.json().catch(() => null)) as
        | { error?: string; message?: string }
        | null;

      if (!res.ok) {
        throw new Error(payload?.message || payload?.error || "Something went wrong. Please try again.");
      }

      setState("success");
      setForm({ name: "", shopName: "", phone: "", email: "", planId: "" });
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Something went wrong. Please try again or WhatsApp us directly.",
      );
      setState("error");
    }
  }

  if (state === "success") {
    return (
      <section
        id="access"
        style={{
          padding: "100px 24px",
          background: "hsl(210 25% 6%)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          minHeight: "400px",
        }}
      >
        <div style={{ textAlign: "center", maxWidth: "480px" }}>
          <div
            style={{
              width: "72px",
              height: "72px",
              borderRadius: "50%",
              background: "hsl(120 60% 45% / 0.12)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              margin: "0 auto 24px",
            }}
          >
            <CheckCircle2 size={36} style={{ color: "hsl(120 60% 50%)" }} />
          </div>
          <h2
            style={{
              fontFamily: "Merriweather, Georgia, serif",
              fontWeight: 900,
              fontSize: "clamp(26px, 4vw, 38px)",
              color: "rgba(255,255,255,0.95)",
              lineHeight: 1.2,
              marginBottom: "16px",
            }}
          >
            {t('access.form.success')}
          </h2>
          <p
            style={{
              fontFamily: "DM Sans, Inter, sans-serif",
              fontSize: "17px",
              lineHeight: 1.72,
              color: "rgba(255,255,255,0.50)",
            }}
          >
            {t('access.form.successDetail')}
          </p>
        </div>
      </section>
    );
  }

  const sortedPlans = plans ? [...plans].sort((a, b) => (a.priority ?? 0) - (b.priority ?? 0)) : [];

  return (
    <section
      id="access"
      style={{
        padding: "100px 24px",
        background: "hsl(210 25% 6%)",
        position: "relative",
        overflow: "hidden",
      }}
    >
      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          top: 0,
          left: "50%",
          transform: "translateX(-50%)",
          width: "800px",
          height: "300px",
          background: "hsl(15 90% 55% / 0.06)",
          filter: "blur(80px)",
          pointerEvents: "none",
        }}
      />

      <div
        style={{
          maxWidth: "1100px",
          margin: "0 auto",
          display: "grid",
          gridTemplateColumns: "1fr",
          gap: "56px",
          alignItems: "start",
          position: "relative",
          zIndex: 1,
        }}
      >
        <div>
          <span
            style={{
              display: "block",
              fontFamily: "DM Sans, Inter, sans-serif",
              fontSize: "11px",
              fontWeight: 800,
              letterSpacing: "0.22em",
              textTransform: "uppercase",
              color: "hsl(15 90% 55%)",
              marginBottom: "16px",
            }}
          >
            {t('access.title')}
          </span>
          <h2
            style={{
              fontFamily: "Merriweather, Georgia, serif",
              fontWeight: 900,
              fontSize: "clamp(28px, 4vw, 46px)",
              lineHeight: 1.12,
              letterSpacing: "-0.02em",
              color: "rgba(255,255,255,0.96)",
              marginBottom: "20px",
            }}
          >
            {t('nav.registerShop')}
            <br />
            <span style={{ color: "hsl(15 90% 55%)" }}>{t('access.title')}</span>
          </h2>
          <p
            style={{
              fontFamily: "DM Sans, Inter, sans-serif",
              fontSize: "17px",
              lineHeight: 1.72,
              color: "rgba(255,255,255,0.48)",
              marginBottom: "36px",
              maxWidth: "440px",
            }}
          >
            {t('access.subtitle')}
          </p>

          <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
            {INCLUDED.map((key) => (
              <div key={key} style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                <CheckCircle2 size={18} style={{ color: "hsl(120 60% 50%)", flexShrink: 0 }} />
                <span
                  style={{
                    fontFamily: "DM Sans, Inter, sans-serif",
                    fontSize: "15px",
                    color: "rgba(255,255,255,0.65)",
                    fontWeight: 400,
                  }}
                >
                  {t(key)}
                </span>
              </div>
            ))}
          </div>

          <div
            style={{
              marginTop: "40px",
              display: "flex",
              alignItems: "center",
              gap: "12px",
            }}
          >
            <Phone size={16} style={{ color: "rgba(255,255,255,0.30)", flexShrink: 0 }} />
            <p
              style={{
                fontFamily: "DM Sans, Inter, sans-serif",
                fontSize: "13.5px",
                color: "rgba(255,255,255,0.30)",
              }}
            >
              Prefer WhatsApp?{" "}
              <a
                href="https://wa.me/923407717202"
                target="_blank"
                rel="noopener noreferrer"
                style={{ color: "hsl(120 60% 55%)", textDecoration: "none", fontWeight: 600 }}
              >
                Chat with us -&gt;
              </a>
            </p>
          </div>
        </div>

        <div
          style={{
            background: "rgba(255,255,255,0.04)",
            border: "1px solid rgba(255,255,255,0.08)",
            borderRadius: "24px",
            padding: "40px 36px",
          }}
        >
          <h3
            style={{
              fontFamily: "Merriweather, Georgia, serif",
              fontWeight: 700,
              fontSize: "22px",
              color: "rgba(255,255,255,0.95)",
              marginBottom: "8px",
            }}
          >
            {t('nav.registerShop')}
          </h3>
          <p
            style={{
              fontFamily: "DM Sans, Inter, sans-serif",
              fontSize: "14px",
              color: "rgba(255,255,255,0.38)",
              marginBottom: "28px",
            }}
          >
            Choose your plan and we&apos;ll call you to confirm.
          </p>

          {/* Plan selector */}
          {sortedPlans.length > 0 && (
            <div style={{ marginBottom: "24px" }}>
              <label
                style={{
                  display: "block",
                  fontFamily: "DM Sans, Inter, sans-serif",
                  fontSize: "11px",
                  fontWeight: 700,
                  textTransform: "uppercase",
                  letterSpacing: "0.12em",
                  color: showPlanError ? "hsl(0 80% 65%)" : "rgba(255,255,255,0.38)",
                  marginBottom: "10px",
                }}
              >
                {showPlanError ? "Please select a plan" : "Select Plan"}
              </label>
              <div style={{
                display: "flex", flexDirection: "column", gap: "8px",
                padding: showPlanError ? "4px" : "0",
                border: showPlanError ? "2px solid hsl(0 80% 65%)" : "2px solid transparent",
                borderRadius: "12px",
              }}>
                {sortedPlans.map((plan) => {
                  const isPopular = plan.popular;
                  const isSelected = form.planId === plan.id;
                  return (
                    <button
                      key={plan.id}
                      type="button"
                      onClick={() => handlePlanSelect(plan.id)}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        padding: "12px 16px",
                        borderRadius: "12px",
                        border: isSelected
                          ? "1.5px solid hsl(15 90% 52%)"
                          : "1.5px solid rgba(255,255,255,0.09)",
                        background: isSelected
                          ? "hsl(15 90% 52% / 0.12)"
                          : "rgba(255,255,255,0.05)",
                        color: "rgba(255,255,255,0.90)",
                        fontFamily: "DM Sans, Inter, sans-serif",
                        fontSize: "14px",
                        cursor: "pointer",
                        transition: "all 0.15s",
                        textAlign: "left",
                        width: "100%",
                      }}
                    >
                      <span style={{ fontWeight: isSelected ? 700 : 500, display: "flex", alignItems: "center", gap: "8px" }}>
                        {plan.name}
                        {isPopular && (
                          <span
                            style={{
                              fontSize: "10px",
                              fontWeight: 800,
                              textTransform: "uppercase",
                              letterSpacing: "0.08em",
                              color: "hsl(15 90% 52%)",
                              background: "hsl(15 90% 52% / 0.18)",
                              padding: "2px 8px",
                              borderRadius: "6px",
                            }}
                          >
                            Popular
                          </span>
                        )}
                      </span>
                      <span style={{ fontSize: "13px", color: "rgba(255,255,255,0.60)", fontWeight: 600 }}>
                        {(() => {
                          const m = plan.pricing.monthly > 0;
                          const y = plan.pricing.yearly > 0;
                          const l = plan.pricing.lifetime > 0;
                          const price = m ? plan.pricing.monthly : y ? plan.pricing.yearly : l ? plan.pricing.lifetime : 0;
                          const sym = plan.pricing.currency === "PKR" ? "Rs. " : "$";
                          const period = m ? "/month" : y ? "/year" : "";
                          return `${sym}${price.toLocaleString("en-US")}${period}`;
                        })()}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
            {[
              { id: "name", labelKey: "access.form.name", placeholder: "Muhammad Usman", type: "text" },
              { id: "shopName", labelKey: "access.form.shopName", placeholder: "Usman Pizza Corner", type: "text" },
              { id: "phone", labelKey: "access.form.phone", placeholder: "0300 0000000", type: "tel" },
              { id: "email", labelKey: "access.form.email", placeholder: "usman@example.com", type: "email" },
            ].map((field) => (
              <div key={field.id}>
                <label
                  htmlFor={field.id}
                  style={{
                    display: "block",
                    fontFamily: "DM Sans, Inter, sans-serif",
                    fontSize: "11px",
                    fontWeight: 700,
                    textTransform: "uppercase",
                    letterSpacing: "0.12em",
                    color: "rgba(255,255,255,0.38)",
                    marginBottom: "8px",
                  }}
                >
                  {t(field.labelKey)}
                </label>
                <input
                  id={field.id}
                  name={field.id}
                  type={field.type}
                  placeholder={field.placeholder}
                  required
                  value={(form as Record<string, string>)[field.id]}
                  onChange={handleChange}
                  style={{
                    width: "100%",
                    padding: "14px 16px",
                    borderRadius: "12px",
                    border: "1.5px solid rgba(255,255,255,0.09)",
                    background: "rgba(255,255,255,0.05)",
                    color: "rgba(255,255,255,0.90)",
                    fontFamily: "DM Sans, Inter, sans-serif",
                    fontSize: "15px",
                    outline: "none",
                    transition: "border-color 0.15s",
                    boxSizing: "border-box",
                  }}
                  onFocus={(e) => (e.target.style.borderColor = "hsl(15 90% 55% / 0.50)")}
                  onBlur={(e) => (e.target.style.borderColor = "rgba(255,255,255,0.09)")}
                />
              </div>
            ))}

            <button
              type="submit"
              disabled={state === "submitting"}
              style={{
                marginTop: "8px",
                width: "100%",
                padding: "16px",
                borderRadius: "12px",
                background: "hsl(15 90% 52%)",
                color: "#fff",
                border: "none",
                cursor: state === "submitting" ? "not-allowed" : "pointer",
                fontFamily: "DM Sans, Inter, sans-serif",
                fontWeight: 800,
                fontSize: "15px",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "8px",
                boxShadow: "0 8px 28px hsl(15 90% 52% / 0.35)",
                opacity: state === "submitting" ? 0.7 : 1,
                transition: "opacity 0.15s, transform 0.15s",
              }}
            >
              {state === "submitting" ? t('access.form.sending') : t('access.form.submit')}
              {state !== "submitting" && <ArrowRight size={17} />}
            </button>

            {state === "error" && (
              <p
                style={{
                  textAlign: "center",
                  fontFamily: "DM Sans, Inter, sans-serif",
                  fontSize: "14px",
                  color: "hsl(0 80% 65%)",
                }}
              >
                {errorMessage || "Something went wrong. Please try again or WhatsApp us directly."}
              </p>
            )}

            <p
              style={{
                textAlign: "center",
                fontFamily: "DM Sans, Inter, sans-serif",
                fontSize: "12px",
                color: "rgba(255,255,255,0.22)",
              }}
            >
              {t('access.guarantee')}
            </p>
          </form>
        </div>
      </div>

      <style>{`
        @media (min-width: 900px) {
          #access > div {
            grid-template-columns: 1fr 1fr !important;
          }
        }
      `}</style>
    </section>
  );
}
