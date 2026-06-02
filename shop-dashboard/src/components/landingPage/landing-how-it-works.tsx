"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { ArrowRight, ClipboardList, UtensilsCrossed, Rocket, CheckCircle2 } from "lucide-react";
import Image from "next/image";
import { useLanguage } from '@/src/lib/i18n/LanguageContext';

const STEPS = [
  { num: "01", icon: ClipboardList, titleKey: "how.step1.title", bodyKey: "how.step1.body" },
  { num: "02", icon: UtensilsCrossed, titleKey: "how.step2.title", bodyKey: "how.step2.body" },
  { num: "03", icon: Rocket, titleKey: "how.step3.title", bodyKey: "how.step3.body" },
];

const HIGHLIGHTS = [
  "how.highlight1",
  "how.highlight2",
  "how.highlight3",
];

function useFadeUpOnScroll(ref: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const items = Array.from(el.querySelectorAll<HTMLElement>("[data-reveal]"));
    items.forEach((item, i) => {
      item.style.opacity = "0";
      item.style.transform = "translateY(28px)";
      item.style.transition = `opacity 0.65s ease ${i * 0.12}s, transform 0.65s ease ${i * 0.12}s`;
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
      { threshold: 0.12 }
    );
    items.forEach((item) => observer.observe(item));
    return () => observer.disconnect();
  }, [ref]);
}

export default function LandingHowItWorks() {
  const { t } = useLanguage();
  const sectionRef = useRef<HTMLElement>(null);
  useFadeUpOnScroll(sectionRef as React.RefObject<HTMLElement>);

  return (
    <section
      ref={sectionRef}
      id="how-it-works"
      style={{
        padding: "100px 24px",
        background: "#fff",
        position: "relative",
      }}
    >
      <div style={{ maxWidth: "1200px", margin: "0 auto" }}>

        {/* ══════════════════════════════════════════
            F-PATTERN · ROW 1 — full-width header
        ══════════════════════════════════════════ */}
        <div style={{ textAlign: "center", marginBottom: "64px" }}>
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
            {t('how.title')}
          </span>
          <h2
            data-reveal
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
            {t('how.headline1')}
            <br />
            <span style={{ color: "hsl(15 90% 52%)" }}>{t('how.headline2')}</span>
          </h2>
          <p
            data-reveal
            style={{
              fontFamily: "DM Sans, Inter, sans-serif",
              fontSize: "17px",
              lineHeight: 1.7,
              color: "hsl(210 10% 42%)",
              maxWidth: "520px",
              margin: "0 auto",
            }}
          >
            {t('how.subtitle')}
          </p>
        </div>

        {/* ══════════════════════════════════════════
            F-PATTERN · ROW 2 — text LEFT · image RIGHT
        ══════════════════════════════════════════ */}
        <div
          className="f-row-2"
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: "56px",
            alignItems: "center",
            marginBottom: "72px",
          }}
        >
          {/* Left — supporting copy + checkmarks */}
          <div data-reveal>
            <h3
              style={{
                fontFamily: "Merriweather, Georgia, serif",
                fontWeight: 800,
                fontSize: "clamp(20px, 2.4vw, 28px)",
                lineHeight: 1.25,
                color: "hsl(210 25% 8%)",
                marginBottom: "16px",
              }}
            >
              {t('how.setupTitle')}
            </h3>
            <p
              style={{
                fontFamily: "DM Sans, Inter, sans-serif",
                fontSize: "15.5px",
                lineHeight: 1.75,
                color: "hsl(210 10% 42%)",
                marginBottom: "28px",
              }}
            >
              {t('how.subtitle')}
            </p>

            <ul
              style={{
                listStyle: "none",
                padding: 0,
                margin: 0,
                display: "flex",
                flexDirection: "column",
                gap: "14px",
              }}
            >
              {HIGHLIGHTS.map((key) => (
                <li
                  key={key}
                  style={{
                    display: "flex",
                    alignItems: "flex-start",
                    gap: "12px",
                    fontFamily: "DM Sans, Inter, sans-serif",
                    fontSize: "15px",
                    color: "hsl(210 15% 20%)",
                    lineHeight: 1.5,
                  }}
                >
                  <CheckCircle2
                    size={18}
                    strokeWidth={2}
                    style={{
                      color: "hsl(15 90% 52%)",
                      flexShrink: 0,
                      marginTop: "2px",
                    }}
                  />
                  {t(key)}
                </li>
              ))}
            </ul>
          </div>

          {/* Right — image */}
          <div
            data-reveal
            style={{
              borderRadius: "24px",
              overflow: "hidden",
              aspectRatio: "4 / 3",
              boxShadow:
                "0 4px 6px hsl(15 30% 20% / 0.04), 0 24px 64px hsl(15 30% 20% / 0.12)",
              border: "1.5px solid hsl(15 30% 90%)",
              position: "relative",
            }}
          >
            {/*
              ↓ Replace this src with your own photo.
              Best: a shop owner at the counter, a QR stand on a table,
              or a customer scanning with their phone.
              Recommended: 4:3 ratio, min 900 × 675 px.
            */}
            <Image
    src="/landing/close-up-hands-holding-device.jpg"
    alt="Pizza shop owner checking online orders on tablet"
    fill
    className="object-cover"
    sizes="(max-width: 768px) 100vw, 50vw"
    quality={75}
  />
            {/* Subtle brand tint overlay */}
            <div
              aria-hidden="true"
              style={{
                position: "absolute",
                inset: 0,
                background:
                  "linear-gradient(135deg, hsl(15 90% 52% / 0.07) 0%, transparent 55%)",
                pointerEvents: "none",
              }}
            />
          </div>
        </div>

        {/* ══════════════════════════════════════════
            F-PATTERN · ROW 3 — full-width step cards
        ══════════════════════════════════════════ */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
            gap: "32px",
            position: "relative",
          }}
        >
          {STEPS.map((step, i) => {
            const Icon = step.icon;
            return (
              <div
                key={step.titleKey}
                data-reveal
                style={{
                  position: "relative",
                  display: "flex",
                  flexDirection: "column",
                  gap: "20px",
                }}
              >
                {/* Connector line (desktop only) */}
                {i < STEPS.length - 1 && (
                  <div
                    aria-hidden="true"
                    className="connector-line"
                    style={{
                      position: "absolute",
                      top: "28px",
                      left: "calc(50% + 48px)",
                      right: "calc(-50% + 48px)",
                      height: "2px",
                      background:
                        "linear-gradient(to right, hsl(15 90% 55% / 0.3), hsl(15 90% 55% / 0.1))",
                      display: "none",
                    }}
                  />
                )}

                {/* Step card */}
                <div
                  style={{
                    background: "hsl(25 30% 97%)",
                    border: "1.5px solid hsl(15 30% 92%)",
                    borderRadius: "20px",
                    padding: "32px 28px",
                    display: "flex",
                    flexDirection: "column",
                    gap: "16px",
                    height: "100%",
                  }}
                >
                  {/* Number + icon row */}
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                    }}
                  >
                    <span
                      style={{
                        fontFamily: "Merriweather, Georgia, serif",
                        fontWeight: 900,
                        fontSize: "13px",
                        color: "hsl(15 90% 52%)",
                        letterSpacing: "0.04em",
                        background: "hsl(15 90% 52% / 0.08)",
                        padding: "4px 12px",
                        borderRadius: "100px",
                        border: "1px solid hsl(15 90% 52% / 0.2)",
                      }}
                    >
                      {step.num}
                    </span>

                    <div
                      style={{
                        width: "44px",
                        height: "44px",
                        borderRadius: "12px",
                        background: "hsl(15 90% 52% / 0.10)",
                        border: "1.5px solid hsl(15 90% 52% / 0.22)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        flexShrink: 0,
                      }}
                    >
                      <Icon size={22} strokeWidth={1.8} color="hsl(15 90% 52%)" />
                    </div>
                  </div>

                  <div>
                    <h3
                      style={{
                        fontFamily: "Merriweather, Georgia, serif",
                        fontWeight: 700,
                        fontSize: "19px",
                        color: "hsl(210 25% 8%)",
                        marginBottom: "10px",
                        lineHeight: 1.3,
                      }}
                    >
                      {t(step.titleKey)}
                    </h3>
                    <p
                      style={{
                        fontFamily: "DM Sans, Inter, sans-serif",
                        fontSize: "14.5px",
                        lineHeight: 1.7,
                        color: "hsl(210 10% 42%)",
                      }}
                    >
                      {t(step.bodyKey)}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Bottom CTA */}
        <div
          data-reveal
          style={{
            marginTop: "64px",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: "20px",
            textAlign: "center",
          }}
        >
          <p
            style={{
              fontFamily: "DM Sans, Inter, sans-serif",
              fontSize: "16px",
              color: "hsl(210 10% 50%)",
            }}
          >
            {t('how.ctaSubtitle')}
          </p>
          <Link
            href="#access"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "8px",
              padding: "16px 32px",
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
            {t('nav.registerShop')}
            <ArrowRight size={17} />
          </Link>
          <p
            style={{
              fontFamily: "DM Sans, Inter, sans-serif",
              fontSize: "13px",
              color: "hsl(210 10% 58%)",
            }}
          >
            {t('access.guarantee')}
          </p>
        </div>
      </div>

      <style>{`
        @media (min-width: 960px) {
          .connector-line { display: block !important; }
        }
        @media (max-width: 768px) {
          .f-row-2 {
            grid-template-columns: 1fr !important;
            gap: 36px !important;
          }
        }
      `}</style>
    </section>
  );
}
