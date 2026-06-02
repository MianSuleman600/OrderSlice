"use client";

import { useEffect, useRef } from "react";
import Image from "next/image";
import { Zap, UtensilsCrossed, Megaphone, Package, Receipt, BarChart2 } from "lucide-react";
import { useLanguage } from '@/src/lib/i18n/LanguageContext';

const FEATURES = [
  { icon: Zap, titleKey: "features.card1.title", bodyKey: "features.card1.body", benefitKey: "features.card1.benefit" },
  { icon: UtensilsCrossed, titleKey: "features.card2.title", bodyKey: "features.card2.body", benefitKey: "features.card2.benefit" },
  { icon: Megaphone, titleKey: "features.card3.title", bodyKey: "features.card3.body", benefitKey: "features.card3.benefit" },
  { icon: Package, titleKey: "features.card4.title", bodyKey: "features.card4.body", benefitKey: "features.card4.benefit" },
  { icon: Receipt, titleKey: "features.card5.title", bodyKey: "features.card5.body", benefitKey: "features.card5.benefit" },
  { icon: BarChart2, titleKey: "features.card6.title", bodyKey: "features.card6.body", benefitKey: "features.card6.benefit" },
];

function useFadeUpOnScroll(ref: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const items = Array.from(el.querySelectorAll<HTMLElement>("[data-card]"));
    items.forEach((card, i) => {
      card.style.opacity = "0";
      card.style.transform = "translateY(24px)";
      card.style.transition = `opacity 0.6s ease ${i * 0.08}s, transform 0.6s ease ${i * 0.08}s`;
    });
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const card = entry.target as HTMLElement;
            card.style.opacity = "1";
            card.style.transform = "translateY(0)";
            observer.unobserve(card);
          }
        });
      },
      { threshold: 0.12 }
    );
    items.forEach((card) => observer.observe(card));
    return () => observer.disconnect();
  }, [ref]);
}

export default function LandingDashboardFeatures() {
  const { t } = useLanguage();
  const sectionRef = useRef<HTMLElement>(null);
  useFadeUpOnScroll(sectionRef as React.RefObject<HTMLElement>);

  return (
    <section
      ref={sectionRef}
      id="dashboard"
      style={{
        padding: "100px 24px",
        background: "#fff",
      }}
    >
      <div style={{ maxWidth: "1200px", margin: "0 auto" }}>
        {/* Header */}
        <div style={{ maxWidth: "620px", marginBottom: "64px" }}>
          <span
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
            {t('features.label')}
          </span>
          <h2
            style={{
              fontFamily: "Merriweather, Georgia, serif",
              fontWeight: 900,
              fontSize: "clamp(28px, 4vw, 46px)",
              lineHeight: 1.12,
              letterSpacing: "-0.02em",
              color: "hsl(210 25% 8%)",
              marginBottom: "20px",
            }}
          >
            {t('features.title1')}
            <br />
            {t('features.title2')}
          </h2>
          <p
            style={{
              fontFamily: "DM Sans, Inter, sans-serif",
              fontSize: "17px",
              lineHeight: 1.72,
              color: "hsl(210 10% 42%)",
              fontWeight: 400,
            }}
          >
            {t('features.subtitle')}
          </p>
        </div>

        {/* Dashboard Screenshot */}
        <div
          style={{
            marginBottom: "64px",
            borderRadius: "20px",
            overflow: "hidden",
            border: "1px solid hsl(15 20% 90%)",
            boxShadow: "0 20px 60px rgba(0,0,0,0.08), 0 4px 16px rgba(0,0,0,0.04)",
          }}
        >
          {/* Fake browser chrome */}
          <div
            style={{
              background: "hsl(210 10% 96%)",
              borderBottom: "1px solid hsl(15 20% 90%)",
              padding: "12px 16px",
              display: "flex",
              alignItems: "center",
              gap: "12px",
            }}
          >
            <div style={{ display: "flex", gap: "6px" }}>
              <span style={{ width: "11px", height: "11px", borderRadius: "50%", background: "#ff5f57", display: "block" }} />
              <span style={{ width: "11px", height: "11px", borderRadius: "50%", background: "#febc2e", display: "block" }} />
              <span style={{ width: "11px", height: "11px", borderRadius: "50%", background: "#28c840", display: "block" }} />
            </div>
            <div
              style={{
                flex: 1,
                maxWidth: "280px",
                height: "24px",
                borderRadius: "6px",
                background: "hsl(210 10% 90%)",
              }}
            />
          </div>
          <div style={{ background: "hsl(25 20% 96%)" }}>
            <Image
              src="/landing/dashboard.png"
              alt="OrderSlice dashboard"
              width={1600}
              height={900}
              className="w-full h-auto"
              style={{ display: "block" }}
              priority
            />
          </div>
        </div>

        {/* Feature Cards — 1 col mobile, 2 col tablet, 3 col desktop */}
        <div className="dashboard-features-grid">
          {FEATURES.map((feature) => {
            const Icon = feature.icon;
            return (
              <div
                key={feature.titleKey}
                data-card
                style={{
                  padding: "28px",
                  borderRadius: "16px",
                  border: "1.5px solid hsl(15 30% 92%)",
                  background: "#fff",
                  display: "flex",
                  flexDirection: "column",
                  gap: "16px",
                  transition: "border-color 0.2s, box-shadow 0.2s, transform 0.2s",
                  cursor: "default",
                }}
                onMouseEnter={(e) => {
                  const el = e.currentTarget as HTMLElement;
                  el.style.borderColor = "hsl(15 90% 55% / 0.35)";
                  el.style.boxShadow = "0 8px 32px rgba(0,0,0,0.08)";
                  el.style.transform = "translateY(-2px)";
                }}
                onMouseLeave={(e) => {
                  const el = e.currentTarget as HTMLElement;
                  el.style.borderColor = "hsl(15 30% 92%)";
                  el.style.boxShadow = "none";
                  el.style.transform = "translateY(0)";
                }}
              >
                <div
                  style={{
                    width: "46px",
                    height: "46px",
                    borderRadius: "12px",
                    background: "hsl(15 90% 55% / 0.08)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Icon size={22} style={{ color: "hsl(15 90% 52%)" }} />
                </div>
                <div>
                  <h3
                    style={{
                      fontFamily: "Merriweather, Georgia, serif",
                      fontWeight: 700,
                      fontSize: "17px",
                      color: "hsl(210 25% 8%)",
                      marginBottom: "8px",
                      lineHeight: 1.3,
                    }}
                  >
                    {t(feature.titleKey)}
                  </h3>
                  <p
                    style={{
                      fontFamily: "DM Sans, Inter, sans-serif",
                      fontSize: "14.5px",
                      lineHeight: 1.65,
                      color: "hsl(210 10% 42%)",
                    }}
                  >
                    {t(feature.bodyKey)}
                  </p>
                  <p
                    style={{
                      marginTop: "14px",
                      fontFamily: "DM Sans, Inter, sans-serif",
                      fontSize: "12.5px",
                      fontWeight: 700,
                      color: "hsl(15 90% 52%)",
                      display: "flex",
                      alignItems: "center",
                      gap: "6px",
                    }}
                  >
                    <span style={{ color: "hsl(120 55% 40%)" }}>✓</span>
                    {t(feature.benefitKey)}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <style>{`
        .dashboard-features-grid {
          display: grid;
          grid-template-columns: 1fr;
          gap: 20px;
        }
        @media (min-width: 640px) {
          .dashboard-features-grid {
            grid-template-columns: 1fr 1fr;
          }
        }
        @media (min-width: 1024px) {
          .dashboard-features-grid {
            grid-template-columns: 1fr 1fr 1fr;
          }
        }
      `}</style>
    </section>
  );
}
