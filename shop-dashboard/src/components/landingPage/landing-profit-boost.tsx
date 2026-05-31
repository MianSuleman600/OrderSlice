"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { TrendingUp, Users, Clock } from "lucide-react";
import Image from "next/image";
import { useLanguage } from '@/src/lib/i18n/LanguageContext';

const STATS = [
  { icon: TrendingUp, num: "27%", labelKey: "profit.stat1" },
  { icon: Users, num: "2×", labelKey: "profit.stat2" },
  { icon: Clock, num: "Max Hours", labelKey: "profit.stat3" },
];

const BENEFITS = [
  { titleKey: "profit.benefit1" },
  { titleKey: "profit.benefit2" },
  { titleKey: "profit.benefit3" },
  { titleKey: "profit.benefit4" },
];

function useFadeUpOnScroll(ref: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const items = Array.from(el.querySelectorAll<HTMLElement>("[data-reveal]"));
    items.forEach((item, i) => {
      item.style.opacity = "0";
      item.style.transform = "translateY(28px)";
      item.style.transition = `opacity 0.7s ease ${i * 0.12}s, transform 0.7s ease ${i * 0.12}s`;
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
      { threshold: 0.15 }
    );
    items.forEach((item) => observer.observe(item));
    return () => observer.disconnect();
  }, [ref]);
}

export default function LandingProfitBoost() {
  const { t } = useLanguage();
  const ref = useRef<HTMLElement>(null);
  useFadeUpOnScroll(ref as React.RefObject<HTMLElement>);

  return (
    <section
      ref={ref}
      style={{
        padding: "100px 24px",
        background: "hsl(25 30% 97%)",
      }}
    >
      <div style={{ maxWidth: "1200px", margin: "0 auto" }}>

        {/* ── Two-column header: Text LEFT · Image RIGHT ── */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: "56px",
            alignItems: "center",
            marginBottom: "72px",
          }}
          className="profit-header-grid"
        >
          {/* Left — text */}
          <div>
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
              {t('profit.label')}
            </span>
            <h2
              data-reveal
              style={{
                fontFamily: "Merriweather, Georgia, serif",
                fontWeight: 900,
                fontSize: "clamp(28px, 3.5vw, 46px)",
                lineHeight: 1.12,
                letterSpacing: "-0.02em",
                color: "hsl(210 25% 8%)",
                marginBottom: "20px",
              }}
            >
              {t('profit.title1')}
              <br />
              <span style={{ color: "hsl(15 90% 52%)" }}>
                {t('profit.title2')}
              </span>
            </h2>
            <p
              data-reveal
              style={{
                fontFamily: "DM Sans, Inter, sans-serif",
                fontSize: "17px",
                lineHeight: 1.72,
                color: "hsl(210 10% 42%)",
                maxWidth: "480px",
              }}
            >
              {t('profit.subtitle')}
            </p>
          </div>

          {/* Right — image */}
          <div
            data-reveal
            style={{
              borderRadius: "24px",
              overflow: "hidden",
              aspectRatio: "4 / 3",
              boxShadow: "0 24px 64px hsl(15 30% 20% / 0.14)",
              position: "relative",
              border: "1.5px solid hsl(15 30% 88%)",
            }}
          >
          
             <Image
    src="/landing/resturant.avif"
    alt="Happy customers at a pizza shop"
    fill
    className="object-cover"
    sizes="(max-width: 768px) 100vw, 50vw"
    quality={75}
    priority={false}
  />
            {/* Subtle warm overlay */}
            <div
              aria-hidden="true"
              style={{
                position: "absolute",
                inset: 0,
                background: "linear-gradient(135deg, hsl(15 90% 52% / 0.06) 0%, transparent 60%)",
                pointerEvents: "none",
              }}
            />
          </div>
        </div>

        {/* ── Stat Cards ── */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
            gap: "20px",
            marginBottom: "60px",
          }}
        >
          {STATS.map((stat) => {
            const Icon = stat.icon;
            return (
              <div
                key={stat.labelKey}
                data-reveal
                style={{
                  background: "#fff",
                  border: "1.5px solid hsl(15 30% 92%)",
                  borderRadius: "20px",
                  padding: "32px 28px",
                  display: "flex",
                  flexDirection: "column",
                  gap: "16px",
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
                  <span
                    style={{
                      fontFamily: "Merriweather, Georgia, serif",
                      fontWeight: 900,
                      fontSize: "clamp(30px, 3.5vw, 44px)",
                      color: "hsl(15 90% 52%)",
                      lineHeight: 1,
                      letterSpacing: "-0.02em",
                      display: "block",
                      marginBottom: "8px",
                    }}
                  >
                    {stat.num}
                  </span>
                  <h3
                    style={{
                      fontFamily: "DM Sans, Inter, sans-serif",
                      fontWeight: 700,
                      fontSize: "13px",
                      textTransform: "uppercase",
                      letterSpacing: "0.06em",
                      color: "hsl(210 25% 20%)",
                      marginBottom: "10px",
                    }}
                  >
                    {t(stat.labelKey)}
                  </h3>
                  <p
                    style={{
                      fontFamily: "DM Sans, Inter, sans-serif",
                      fontSize: "14.5px",
                      lineHeight: 1.65,
                      color: "hsl(210 10% 45%)",
                    }}
                  >
                    {t(stat.labelKey)}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        {/* ── Benefits panel ── */}
        <div
          data-reveal
          style={{
            borderRadius: "20px",
            overflow: "hidden",
            border: "1.5px solid hsl(15 30% 88%)",
            background: "#fff",
          }}
        >
          {/* Panel header */}
          <div
            style={{
              background: "hsl(210 25% 10%)",
              padding: "20px 32px",
            }}
          >
            <h3
              style={{
                fontFamily: "Merriweather, Georgia, serif",
                fontWeight: 700,
                fontSize: "18px",
                color: "rgba(255,255,255,0.92)",
                margin: 0,
              }}
            >
              What You Get with OrderSlice
            </h3>
          </div>

          {/* 2×2 benefit grid */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
            }}
          >
            {BENEFITS.map((b, i) => (
              <div
                key={b.titleKey}
                style={{
                  padding: "28px 32px",
                  borderRight: i % 2 === 0 ? "1px solid hsl(15 20% 93%)" : "none",
                  borderBottom: i < 2 ? "1px solid hsl(15 20% 93%)" : "none",
                  display: "flex",
                  flexDirection: "column",
                  gap: "10px",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <div
                    style={{
                      width: "8px",
                      height: "8px",
                      borderRadius: "50%",
                      background: "hsl(15 90% 52%)",
                      flexShrink: 0,
                    }}
                  />
                  <h4
                    style={{
                      fontFamily: "Merriweather, Georgia, serif",
                      fontWeight: 700,
                      fontSize: "15px",
                      color: "hsl(210 25% 8%)",
                      margin: 0,
                    }}
                  >
                    {t(b.titleKey)}
                  </h4>
                </div>
                <p
                  style={{
                    fontFamily: "DM Sans, Inter, sans-serif",
                    fontSize: "14px",
                    lineHeight: 1.68,
                    color: "hsl(210 10% 45%)",
                    margin: 0,
                    paddingLeft: "18px",
                  }}
                >
                  {t(b.titleKey)}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* ── CTA ── */}
        <div data-reveal style={{ marginTop: "48px", textAlign: "center" }}>
          <Link
            href="#access"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "8px",
              padding: "16px 36px",
              borderRadius: "14px",
              background: "hsl(15 90% 52%)",
              color: "#fff",
              textDecoration: "none",
              fontFamily: "DM Sans, Inter, sans-serif",
              fontWeight: 700,
              fontSize: "15px",
              boxShadow: "0 8px 28px hsl(15 90% 52% / 0.32)",
              transition: "transform 0.15s, box-shadow 0.15s",
            }}
            onMouseEnter={(e) => {
              (e.currentTarget as HTMLElement).style.transform = "translateY(-2px)";
              (e.currentTarget as HTMLElement).style.boxShadow =
                "0 12px 36px hsl(15 90% 52% / 0.42)";
            }}
            onMouseLeave={(e) => {
              (e.currentTarget as HTMLElement).style.transform = "translateY(0)";
              (e.currentTarget as HTMLElement).style.boxShadow =
                "0 8px 28px hsl(15 90% 52% / 0.32)";
            }}
          >
            {t('pwa.cta')} →
          </Link>
        </div>
      </div>

      <style>{`
        @media (max-width: 768px) {
          .profit-header-grid {
            grid-template-columns: 1fr !important;
          }
        }
      `}</style>
    </section>
  );
}