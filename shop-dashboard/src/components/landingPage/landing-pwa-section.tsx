"use client";

import { useEffect, useRef } from "react";
import { CheckCircle2, Wifi, Gift, Zap, Star } from "lucide-react";
import { useLanguage } from '@/src/lib/i18n/LanguageContext';

const FEATURES = [
  { titleKey: "pwa.feature1.title", bodyKey: "pwa.feature1.body" },
  { titleKey: "pwa.feature2.title", bodyKey: "pwa.feature2.body" },
  { titleKey: "pwa.feature3.title", bodyKey: "pwa.feature3.body" },
  { titleKey: "pwa.feature4.title", bodyKey: "pwa.feature4.body" },
];

function useFadeInOnScroll(ref: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const targets = Array.from(el.querySelectorAll<HTMLElement>("[data-reveal]"));
    targets.forEach((t, i) => {
      t.style.opacity = "0";
      t.style.transform = "translateY(20px)";
      t.style.transition = `opacity 0.65s ease ${i * 0.1}s, transform 0.65s ease ${i * 0.1}s`;
    });
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const el = entry.target as HTMLElement;
            el.style.opacity = "1";
            el.style.transform = "translateY(0)";
            observer.unobserve(el);
          }
        });
      },
      { threshold: 0.1 }
    );
    targets.forEach((t) => observer.observe(t));
    return () => observer.disconnect();
  }, [ref]);
}

function PhoneMockup() {
  return (
    <div
      style={{
        position: "relative",
        width: "min(280px, 86vw)",
        margin: "0 auto",
      }}
    >
      {/* Glow behind phone */}
      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          bottom: "-40px",
          left: "50%",
          transform: "translateX(-50%)",
          width: "200px",
          height: "60px",
          background: "hsl(15 90% 55% / 0.25)",
          filter: "blur(30px)",
          borderRadius: "50%",
        }}
      />

      {/* Phone shell */}
      <div
        style={{
          position: "relative",
          width: "100%",
          aspectRatio: "280/580",
          borderRadius: "44px",
          border: "10px solid hsl(210 25% 12%)",
          background: "#fff",
          overflow: "hidden",
          boxShadow: "0 40px 100px rgba(0,0,0,0.22), 0 0 0 1px rgba(0,0,0,0.08)",
        }}
      >
        {/* Notch */}
        <div
          style={{
            position: "absolute",
            top: 0,
            left: "50%",
            transform: "translateX(-50%)",
            width: "88px",
            height: "24px",
            background: "hsl(210 25% 12%)",
            borderRadius: "0 0 18px 18px",
            zIndex: 10,
          }}
        />

        {/* Screen content */}
        <div
          style={{
            paddingTop: "34px",
            paddingLeft: "14px",
            paddingRight: "14px",
            paddingBottom: "14px",
            height: "100%",
            display: "flex",
            flexDirection: "column",
            gap: "10px",
            overflowY: "auto",
          }}
        >
          {/* Status bar */}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontSize: "9px", fontWeight: 700, color: "#333" }}>9:41</span>
            <Wifi size={10} style={{ color: "#555" }} />
          </div>

          {/* Shop name */}
          <div>
            <p style={{ fontSize: "11px", fontWeight: 800, color: "hsl(210 25% 10%)", letterSpacing: "0.02em" }}>
              Usman Pizza Corner 🍕
            </p>
          </div>

          {/* Promo Banner */}
          <div
            style={{
              borderRadius: "12px",
              padding: "10px 12px",
              background: "linear-gradient(135deg, hsl(15 90% 52%), hsl(25 90% 58%))",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <div>
              <p style={{ fontSize: "8px", fontWeight: 700, color: "rgba(255,255,255,0.7)", letterSpacing: "0.08em", textTransform: "uppercase" }}>Today Only</p>
              <p style={{ fontSize: "11px", fontWeight: 800, color: "#fff", marginTop: "2px" }}>Buy 1 Get 1 Free 🎉</p>
            </div>
            <span style={{ fontSize: "18px" }}>🍕</span>
          </div>

          {/* Menu item card */}
          <div
            style={{
              borderRadius: "12px",
              border: "1px solid hsl(15 30% 90%)",
              padding: "10px",
              display: "flex",
              gap: "8px",
              alignItems: "center",
            }}
          >
            <div
              style={{
                width: "46px",
                height: "46px",
                borderRadius: "10px",
                background: "hsl(25 60% 92%)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "20px",
                flexShrink: 0,
              }}
            >
              🍕
            </div>
            <div style={{ flex: 1 }}>
              <p style={{ fontSize: "11px", fontWeight: 700, color: "hsl(210 25% 10%)" }}>Margherita Large</p>
              <p style={{ fontSize: "9px", color: "#999", marginTop: "1px" }}>Extra cheese, fresh basil</p>
              <p style={{ fontSize: "11px", fontWeight: 800, color: "hsl(15 90% 52%)", marginTop: "3px" }}>Rs. 850</p>
            </div>
            <button
              style={{
                width: "26px",
                height: "26px",
                borderRadius: "50%",
                background: "hsl(15 90% 52%)",
                border: "none",
                color: "#fff",
                fontSize: "16px",
                fontWeight: 700,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: "default",
                flexShrink: 0,
                lineHeight: 1,
                paddingBottom: "2px",
              }}
            >
              +
            </button>
          </div>

          {/* Order Status */}
          <div
            style={{
              borderRadius: "12px",
              padding: "12px",
              background: "hsl(210 25% 10%)",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "6px", marginBottom: "10px" }}>
              <Zap size={11} style={{ color: "hsl(15 90% 55%)", fill: "hsl(15 90% 55%)" }} />
              <span style={{ fontSize: "9px", fontWeight: 700, color: "#fff", letterSpacing: "0.08em", textTransform: "uppercase" }}>
                Your Order Status
              </span>
            </div>
            <div
              style={{
                height: "5px",
                borderRadius: "10px",
                background: "rgba(255,255,255,0.10)",
                marginBottom: "8px",
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  width: "60%",
                  height: "100%",
                  background: "hsl(15 90% 55%)",
                  borderRadius: "10px",
                }}
              />
            </div>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              {["Received", "Preparing", "Ready"].map((step, i) => (
                <span
                  key={step}
                  style={{
                    fontSize: "7px",
                    fontWeight: 700,
                    textTransform: "uppercase",
                    letterSpacing: "0.06em",
                    color: i <= 1 ? "hsl(15 90% 65%)" : "rgba(255,255,255,0.28)",
                  }}
                >
                  {step}
                </span>
              ))}
            </div>
          </div>

          {/* Loyalty Points */}
          <div
            style={{
              borderRadius: "12px",
              padding: "10px 12px",
              background: "hsl(45 90% 60% / 0.10)",
              border: "1px solid hsl(45 80% 60% / 0.25)",
              display: "flex",
              alignItems: "center",
              gap: "10px",
            }}
          >
            <div
              style={{
                width: "32px",
                height: "32px",
                borderRadius: "8px",
                background: "hsl(45 85% 55%)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}
            >
              <Gift size={15} style={{ color: "#fff" }} />
            </div>
            <div>
              <p style={{ fontSize: "11px", fontWeight: 800, color: "hsl(210 25% 10%)" }}>240 Points</p>
              <p style={{ fontSize: "9px", fontWeight: 600, color: "hsl(15 90% 50%)", textTransform: "uppercase", letterSpacing: "0.06em" }}>
                Redeem for free pizza
              </p>
            </div>
          </div>

          {/* CTA Button */}
          <div
            style={{
              marginTop: "auto",
              height: "40px",
              borderRadius: "12px",
              background: "hsl(15 90% 52%)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontWeight: 800,
              fontSize: "11px",
              color: "#fff",
              letterSpacing: "0.08em",
              textTransform: "uppercase",
            }}
          >
            Place Order
          </div>
        </div>
      </div>

      {/* Rating bubble */}
      <div
        style={{
          position: "absolute",
          top: "40px",
          right: "-40px",
          background: "#fff",
          borderRadius: "16px",
          padding: "10px 14px",
          boxShadow: "0 8px 32px rgba(0,0,0,0.12)",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: "4px",
          border: "1px solid hsl(15 30% 92%)",
        }}
      >
        <div style={{ display: "flex", gap: "2px" }}>
          {[...Array(5)].map((_, i) => (
            <Star key={i} size={10} style={{ color: "hsl(45 90% 50%)", fill: "hsl(45 90% 50%)" }} />
          ))}
        </div>
        <span style={{ fontFamily: "DM Sans, Inter, sans-serif", fontSize: "10px", fontWeight: 700, color: "hsl(210 25% 10%)" }}>
          4.9 / 5
        </span>
        <span style={{ fontFamily: "DM Sans, Inter, sans-serif", fontSize: "8px", color: "#999" }}>
          Customer rating
        </span>
      </div>
    </div>
  );
}

export default function LandingPwaSection() {
  const { t } = useLanguage();
  const sectionRef = useRef<HTMLElement>(null);
  useFadeInOnScroll(sectionRef as React.RefObject<HTMLElement>);

  return (
    <section
      ref={sectionRef}
      id="features"
      style={{
        padding: "100px 24px",
        background: "hsl(25 30% 97%)",
      }}
    >
      <div
        style={{
          maxWidth: "1200px",
          margin: "0 auto",
          display: "grid",
          gridTemplateColumns: "1fr",
          gap: "64px",
          alignItems: "center",
        }}
      >
        {/* Text column */}
        <div style={{ maxWidth: "560px" }}>
          <span
            data-reveal
            style={{
              display: "block",
              fontFamily: "DM Sans, Inter, sans-serif",
              fontSize: "11px",
              fontWeight: 800,
              letterSpacing: "0.22em",
              textTransform: "uppercase",
              color: "hsl(15 90% 52%)",
              marginBottom: "16px",
            }}
          >
            {t('pwa.label')}
          </span>

          <h2
            data-reveal
            style={{
              fontFamily: "Merriweather, Georgia, serif",
              fontWeight: 900,
              fontSize: "clamp(28px, 4vw, 44px)",
              lineHeight: 1.12,
              letterSpacing: "-0.02em",
              color: "hsl(210 25% 8%)",
              marginBottom: "20px",
            }}
          >
            {t('pwa.title1')}
            <br />
            {t('pwa.title2')}
          </h2>

          <p
            data-reveal
            style={{
              fontFamily: "DM Sans, Inter, sans-serif",
              fontSize: "17px",
              lineHeight: 1.72,
              color: "hsl(210 10% 42%)",
              marginBottom: "40px",
              maxWidth: "480px",
            }}
          >
            {t('pwa.subtitle')}
          </p>

          <div style={{ display: "flex", flexDirection: "column", gap: "22px" }}>
            {FEATURES.map((f) => (
              <div
                key={f.titleKey}
                data-reveal
                style={{ display: "flex", alignItems: "flex-start", gap: "14px" }}
              >
                <CheckCircle2
                  size={20}
                  style={{ color: "hsl(120 55% 42%)", flexShrink: 0, marginTop: "2px" }}
                />
                <div>
                  <p
                    style={{
                      fontFamily: "DM Sans, Inter, sans-serif",
                      fontWeight: 700,
                      fontSize: "15.5px",
                      color: "hsl(210 25% 8%)",
                      marginBottom: "4px",
                    }}
                  >
                    {t(f.titleKey)}
                  </p>
                  <p
                    style={{
                      fontFamily: "DM Sans, Inter, sans-serif",
                      fontSize: "14px",
                      lineHeight: 1.65,
                      color: "hsl(210 10% 42%)",
                    }}
                  >
                    {t(f.bodyKey)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Phone mockup column */}
        <div data-reveal style={{ display: "flex", justifyContent: "center" }}>
          <PhoneMockup />
        </div>
      </div>

      <style>{`
        @media (min-width: 960px) {
          #features > div {
            grid-template-columns: 1fr 1fr !important;
          }
          #features > div > div:last-child {
            justify-content: flex-end !important;
          }
        }
      `}</style>
    </section>
  );
}