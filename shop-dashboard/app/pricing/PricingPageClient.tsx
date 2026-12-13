"use client";

import { useState, useCallback } from "react";
import Link from "next/link";
import { Check, X, Loader2, ArrowRight, AlertCircle } from "lucide-react";
import { useLanguage } from '@/src/lib/i18n/LanguageContext';
import { LanguageProvider } from '@/src/lib/i18n/LanguageContext';
import { usePlans } from '@/src/features/payments/hooks/useSubscription';
import LandingHeader from '@/src/components/landingPage/LandingHeader';
import LandingFooter from '@/src/components/landingPage/landing-footer';
import type { PlanConfig } from '@/src/features/payments/types';

function LeadCaptureModal({
  open,
  onClose,
  selectedPlan,
}: {
  open: boolean;
  onClose: () => void;
  selectedPlan: PlanConfig | null;
}) {
  const { t } = useLanguage();
  const [name, setName] = useState("");
  const [shopName, setShopName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "submitting" | "success" | "error">("idle");
  const [errorMsg, setErrorMsg] = useState("");

  const handleSubmit = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus("submitting");
    setErrorMsg("");

    try {
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, shopName, phone, email, planId: selectedPlan?.id }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || t('lead.form.error'));
      }
      setStatus("success");
    } catch (err) {
      setStatus("error");
      setErrorMsg(err instanceof Error ? err.message : t('lead.form.error'));
    }
  }, [name, shopName, phone, email, selectedPlan, t]);

  if (!open) return null;

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 100,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "16px",
        background: "rgba(0,0,0,0.5)",
        backdropFilter: "blur(4px)",
      }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        style={{
          background: "#fff",
          borderRadius: "20px",
          maxWidth: "480px",
          width: "100%",
          padding: "36px 32px 32px",
          position: "relative",
          boxShadow: "0 24px 64px rgba(0,0,0,0.2)",
        }}
      >
        <button
          type="button"
          onClick={onClose}
          style={{
            position: "absolute",
            top: "16px",
            right: "16px",
            background: "hsl(214 20% 94%)",
            border: "none",
            borderRadius: "50%",
            width: "36px",
            height: "36px",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            cursor: "pointer",
            color: "hsl(210 20% 35%)",
          }}
        >
          <X size={18} />
        </button>

        {status === "success" ? (
          <div style={{ textAlign: "center", padding: "24px 0" }}>
            <div
              style={{
                width: "56px",
                height: "56px",
                borderRadius: "50%",
                background: "hsl(120 60% 95%)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                margin: "0 auto 20px",
              }}
            >
              <Check size={28} style={{ color: "hsl(120 60% 38%)" }} />
            </div>
            <p
              style={{
                fontFamily: "DM Sans, Inter, sans-serif",
                fontSize: "16px",
                fontWeight: 600,
                color: "hsl(210 25% 8%)",
              }}
            >
              {t('lead.form.success')}
            </p>
          </div>
        ) : (
          <>
            <h2
              style={{
                fontFamily: "Merriweather, Georgia, serif",
                fontWeight: 900,
                fontSize: "22px",
                color: "hsl(210 25% 8%)",
                margin: "0 0 6px",
              }}
            >
              {t('lead.title')}
            </h2>
            <p
              style={{
                fontFamily: "DM Sans, Inter, sans-serif",
                fontSize: "14px",
                color: "hsl(210 12% 50%)",
                margin: "0 0 24px",
                lineHeight: 1.5,
              }}
            >
              {t('lead.subtitle')}
            </p>

            {selectedPlan && (
              <div
                style={{
                  background: "hsl(15 90% 52% / 0.08)",
                  border: "1px solid hsl(15 90% 52% / 0.2)",
                  borderRadius: "10px",
                  padding: "12px 16px",
                  marginBottom: "20px",
                  fontFamily: "DM Sans, Inter, sans-serif",
                  fontSize: "13px",
                  fontWeight: 500,
                  color: "hsl(15 80% 35%)",
                }}
              >
                Selected plan: <strong>{selectedPlan.name}</strong>
              </div>
            )}

            <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
              <input
                placeholder={t('lead.form.name')}
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                style={{
                  padding: "12px 16px",
                  borderRadius: "10px",
                  border: "1px solid hsl(214 20% 86%)",
                  fontFamily: "DM Sans, Inter, sans-serif",
                  fontSize: "14px",
                  outline: "none",
                  width: "100%",
                  boxSizing: "border-box",
                }}
              />
              <input
                placeholder={t('lead.form.shopName')}
                value={shopName}
                onChange={(e) => setShopName(e.target.value)}
                required
                style={{
                  padding: "12px 16px",
                  borderRadius: "10px",
                  border: "1px solid hsl(214 20% 86%)",
                  fontFamily: "DM Sans, Inter, sans-serif",
                  fontSize: "14px",
                  outline: "none",
                  width: "100%",
                  boxSizing: "border-box",
                }}
              />
              <input
                placeholder={t('lead.form.phone')}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                required
                style={{
                  padding: "12px 16px",
                  borderRadius: "10px",
                  border: "1px solid hsl(214 20% 86%)",
                  fontFamily: "DM Sans, Inter, sans-serif",
                  fontSize: "14px",
                  outline: "none",
                  width: "100%",
                  boxSizing: "border-box",
                }}
              />
              <input
                placeholder={t('lead.form.email')}
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                style={{
                  padding: "12px 16px",
                  borderRadius: "10px",
                  border: "1px solid hsl(214 20% 86%)",
                  fontFamily: "DM Sans, Inter, sans-serif",
                  fontSize: "14px",
                  outline: "none",
                  width: "100%",
                  boxSizing: "border-box",
                }}
              />

              {status === "error" && (
                <p
                  style={{
                    fontFamily: "DM Sans, Inter, sans-serif",
                    fontSize: "12px",
                    color: "hsl(0 80% 50%)",
                    margin: 0,
                  }}
                >
                  {errorMsg}
                </p>
              )}

              <button
                type="submit"
                disabled={status === "submitting"}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "8px",
                  fontFamily: "DM Sans, Inter, sans-serif",
                  fontWeight: 700,
                  fontSize: "14px",
                  textTransform: "uppercase",
                  letterSpacing: "0.07em",
                  color: "#fff",
                  background: status === "submitting" ? "hsl(15 90% 60%)" : "hsl(15 90% 52%)",
                  border: "none",
                  padding: "14px 24px",
                  borderRadius: "10px",
                  cursor: status === "submitting" ? "not-allowed" : "pointer",
                  marginTop: "4px",
                  transition: "background 0.15s",
                }}
              >
                {status === "submitting" ? (
                  <Loader2 size={16} style={{ animation: "spin 1s linear infinite" }} />
                ) : (
                  <ArrowRight size={16} />
                )}
                {status === "submitting" ? t('lead.form.sending') : t('lead.form.submit')}
              </button>
            </form>
          </>
        )}
      </div>
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}

function formatPrice(amount: number, currency: string): string {
  if (amount === 0) return "Free";
  const sym = currency === "PKR" ? "Rs. " : "$";
  return `${sym}${amount.toLocaleString("en-US")}`;
}

function formatPeriod(plan: PlanConfig): string {
  if (plan.pricing.monthly > 0) return "/month";
  if (plan.pricing.yearly > 0) return "/year";
  return "";
}

function isUnlimited(val: number): boolean {
  return val === -1 || val === Infinity;
}

function PricingCard({
  plan,
  onGetStarted,
}: {
  plan: PlanConfig;
  onGetStarted: (plan: PlanConfig) => void;
}) {
  const { t } = useLanguage();
  const isPopular = plan.popular && plan.id !== 'hybrid';

  const hasMonthlyPrice = plan.pricing.monthly > 0;
  const hasYearlyPrice = plan.pricing.yearly > 0;
  const hasLifetimePrice = plan.pricing.lifetime > 0;

  const displayPrice = hasMonthlyPrice
    ? plan.pricing.monthly
    : hasYearlyPrice
    ? plan.pricing.yearly
    : hasLifetimePrice
    ? plan.pricing.lifetime
    : 0;
  const displayCurrency = plan.pricing.currency;
  const period = formatPeriod(plan);

  const orderLabel = isUnlimited(plan.monthlyOrderLimit)
    ? t('pricing.unlimited')
    : t('pricing.orders').replace('{limit}', String(plan.monthlyOrderLimit));

  return (
    <div
      style={{
        background: "#fff",
        borderRadius: "20px",
        border: isPopular ? "2px solid hsl(15 90% 52%)" : "1px solid hsl(214 20% 88%)",
        padding: "40px 32px",
        position: "relative",
        display: "flex",
        flexDirection: "column",
        boxShadow: isPopular ? "0 12px 40px hsl(15 90% 52% / 0.12)" : "0 4px 16px rgba(0,0,0,0.04)",
      }}
    >
      {isPopular && (
        <div
          style={{
            position: "absolute",
            top: "-13px",
            left: "50%",
            transform: "translateX(-50%)",
            background: "hsl(15 90% 52%)",
            color: "#fff",
            fontFamily: "DM Sans, Inter, sans-serif",
            fontSize: "11px",
            fontWeight: 800,
            textTransform: "uppercase",
            letterSpacing: "0.1em",
            padding: "5px 18px",
            borderRadius: "20px",
          }}
        >
          Most Popular
        </div>
      )}

      <h3
        style={{
          fontFamily: "DM Sans, Inter, sans-serif",
          fontSize: "20px",
          fontWeight: 700,
          color: "hsl(210 25% 8%)",
          margin: "0 0 6px",
        }}
      >
        {plan.name}
      </h3>

      {plan.description && (
        <p
          style={{
            fontFamily: "DM Sans, Inter, sans-serif",
            fontSize: "14px",
            color: "hsl(210 12% 50%)",
            margin: "0 0 24px",
            lineHeight: 1.5,
          }}
        >
          {plan.description}
        </p>
      )}

      <div style={{ marginBottom: "24px" }}>
        <span
          style={{
            fontFamily: "Merriweather, Georgia, serif",
            fontSize: "42px",
            fontWeight: 900,
            color: "hsl(210 25% 8%)",
          }}
        >
          {displayPrice === 0 ? t('pricing.free') : formatPrice(displayPrice, displayCurrency)}
        </span>
        {period && (
          <span
            style={{
              fontFamily: "DM Sans, Inter, sans-serif",
              fontSize: "16px",
              color: "hsl(210 12% 50%)",
              marginLeft: "4px",
            }}
          >
            {period}
          </span>
        )}
      </div>

      <div
        style={{
          fontFamily: "DM Sans, Inter, sans-serif",
          fontSize: "14px",
          fontWeight: 600,
          color: "hsl(210 20% 35%)",
          padding: "12px 16px",
          background: "hsl(210 25% 96%)",
          borderRadius: "10px",
          marginBottom: "28px",
          textAlign: "center",
        }}
      >
        {orderLabel}
      </div>

      <ul
        style={{
          listStyle: "none",
          padding: 0,
          margin: "0 0 32px",
          display: "flex",
          flexDirection: "column",
          gap: "14px",
          flex: 1,
        }}
      >
        {plan.features.map((feature, i) => (
          <li
            key={i}
            style={{
              display: "flex",
              alignItems: "flex-start",
              gap: "10px",
              fontFamily: "DM Sans, Inter, sans-serif",
              fontSize: "14px",
              color: feature.included ? "hsl(210 20% 25%)" : "hsl(210 10% 62%)",
              lineHeight: 1.5,
            }}
          >
            <Check
              size={18}
              style={{
                flexShrink: 0,
                marginTop: "1px",
                color: feature.included ? "hsl(15 90% 52%)" : "hsl(210 10% 70%)",
              }}
            />
            {feature.text}
          </li>
        ))}
      </ul>

      <button
        type="button"
        onClick={() => onGetStarted(plan)}
        style={{
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          fontFamily: "DM Sans, Inter, sans-serif",
          fontWeight: 700,
          fontSize: "14px",
          textTransform: "uppercase",
          letterSpacing: "0.07em",
          color: isPopular ? "#fff" : "hsl(15 90% 52%)",
          background: isPopular ? "hsl(15 90% 52%)" : "transparent",
          border: isPopular ? "none" : "1.5px solid hsl(15 90% 52%)",
          padding: "14px 24px",
          borderRadius: "11px",
          cursor: "pointer",
          transition: "all 0.15s",
        }}
      >
        {t('pricing.cta')}
      </button>
    </div>
  );
}

function PricingSkeleton() {
  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
        gap: "28px",
        maxWidth: "1120px",
        margin: "0 auto",
        padding: "0 24px",
      }}
    >
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          style={{
            background: "#fff",
            borderRadius: "20px",
            border: "1px solid hsl(214 20% 88%)",
            padding: "40px 32px",
            display: "flex",
            flexDirection: "column",
            gap: "16px",
            animation: "pulse 1.5s ease-in-out infinite",
          }}
        >
          <div style={{ height: "20px", width: "40%", background: "hsl(214 20% 90%)", borderRadius: "4px" }} />
          <div style={{ height: "14px", width: "70%", background: "hsl(214 20% 90%)", borderRadius: "4px" }} />
          <div style={{ height: "42px", width: "30%", background: "hsl(214 20% 90%)", borderRadius: "4px", marginTop: "16px" }} />
          <div style={{ height: "44px", width: "100%", background: "hsl(214 20% 90%)", borderRadius: "8px" }} />
          <div style={{ height: "14px", width: "80%", background: "hsl(214 20% 90%)", borderRadius: "4px", marginTop: "8px" }} />
          <div style={{ height: "14px", width: "60%", background: "hsl(214 20% 90%)", borderRadius: "4px" }} />
          <div style={{ height: "14px", width: "70%", background: "hsl(214 20% 90%)", borderRadius: "4px" }} />
          <div style={{ height: "48px", width: "100%", background: "hsl(214 20% 90%)", borderRadius: "11px", marginTop: "auto" }} />
        </div>
      ))}
      <style>{`@keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.5; } }`}</style>
    </div>
  );
}

function PricingCards() {
  const { t } = useLanguage();
  const { data: plans, isLoading, isError, refetch } = usePlans();
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<PlanConfig | null>(null);

  const handleGetStarted = (plan: PlanConfig) => {
    setSelectedPlan(plan);
    setModalOpen(true);
  };

  if (isLoading) return <PricingSkeleton />;

  if (isError) {
    return (
      <div style={{ textAlign: "center", padding: "80px 24px" }}>
        <AlertCircle size={32} style={{ color: "hsl(15 90% 52%)", margin: "0 auto 16px", display: "block" }} />
        <p
          style={{
            fontFamily: "DM Sans, Inter, sans-serif",
            fontSize: "16px",
            color: "hsl(210 12% 50%)",
            marginBottom: "16px",
          }}
        >
          Could not load pricing plans.
        </p>
        <button
          type="button"
          onClick={() => refetch()}
          style={{
            fontFamily: "DM Sans, Inter, sans-serif",
            fontWeight: 600,
            fontSize: "14px",
            color: "#fff",
            background: "hsl(15 90% 52%)",
            border: "none",
            padding: "12px 24px",
            borderRadius: "10px",
            cursor: "pointer",
          }}
        >
          Try Again
        </button>
      </div>
    );
  }

  if (!plans) return null;

  const hybridPlan = plans.find(plan => plan.id === 'hybrid');
  const visiblePlans = hybridPlan ? [hybridPlan] : [...plans].sort((a, b) => (a.priority ?? 0) - (b.priority ?? 0));

  return (
    <>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
          gap: "28px",
          maxWidth: "1120px",
          margin: "0 auto",
          padding: "0 24px",
        }}
      >
        {visiblePlans.map((plan) => (
          <PricingCard key={plan.id} plan={plan} onGetStarted={handleGetStarted} />
        ))}
      </div>

      <LeadCaptureModal open={modalOpen} onClose={() => setModalOpen(false)} selectedPlan={selectedPlan} />
    </>
  );
}

function PageHeader() {
  const { t } = useLanguage();

  return (
    <div style={{ textAlign: "center", marginBottom: "56px", padding: "0 24px" }}>
      <span
        style={{
          display: "inline-block",
          fontFamily: "DM Sans, Inter, sans-serif",
          fontSize: "11px",
          fontWeight: 800,
          textTransform: "uppercase",
          letterSpacing: "0.16em",
          color: "hsl(15 80% 45%)",
          marginBottom: "12px",
        }}
      >
        {t('pricing.label')}
      </span>
      <h1
        style={{
          fontFamily: "Merriweather, Georgia, serif",
          fontWeight: 900,
          fontSize: "clamp(32px, 4vw, 44px)",
          color: "hsl(210 25% 8%)",
          margin: "0 0 12px",
          lineHeight: 1.2,
        }}
      >
        {t('pricing.title')}
      </h1>
      <p
        style={{
          fontFamily: "DM Sans, Inter, sans-serif",
          fontSize: "16px",
          color: "hsl(210 12% 50%)",
          maxWidth: "520px",
          margin: "0 auto",
          lineHeight: 1.6,
        }}
      >
        {t('pricing.subtitle')}
      </p>
    </div>
  );
}

export default function PricingPageClient() {
  return (
    <LanguageProvider>
      <LandingHeader />
      <main style={{ minHeight: "60vh", padding: "96px 0 80px", background: "hsl(210 25% 98%)" }}>
        <PageHeader />
        <PricingCards />
      </main>
      <LandingFooter />
    </LanguageProvider>
  );
}
