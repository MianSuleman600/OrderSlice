"use client";

import { useEffect, useRef } from "react";
import { PhoneCall, PenLine, EyeOff, CreditCard, AlertTriangle } from "lucide-react";
import { useLanguage } from '@/src/lib/i18n/LanguageContext';

const PROBLEMS = [
  { icon: PhoneCall, statIcon: AlertTriangle, titleKey: "problem.card1.title", bodyKey: "problem.card1.body", statKey: "problem.card1.stat" },
  { icon: PenLine, statIcon: AlertTriangle, titleKey: "problem.card2.title", bodyKey: "problem.card2.body", statKey: "problem.card2.stat" },
  { icon: EyeOff, statIcon: AlertTriangle, titleKey: "problem.card3.title", bodyKey: "problem.card3.body", statKey: "problem.card3.stat" },
  { icon: CreditCard, statIcon: AlertTriangle, titleKey: "problem.card4.title", bodyKey: "problem.card4.body", statKey: "problem.card4.stat" },
];

function useFadeUpOnScroll(ref: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const cards = Array.from(el.querySelectorAll<HTMLElement>("[data-card]"));
    cards.forEach((card, i) => {
      card.style.opacity = "0";
      card.style.transform = "translateY(28px)";
      card.style.transition = `opacity 0.6s ease ${i * 0.1}s, transform 0.6s ease ${i * 0.1}s`;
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
    cards.forEach((card) => observer.observe(card));
    return () => observer.disconnect();
  }, [ref]);
}

export default function LandingProblemSection() {
  const { t } = useLanguage();
  const sectionRef = useRef<HTMLElement>(null);
  useFadeUpOnScroll(sectionRef as React.RefObject<HTMLElement>);

  return (
    <section
      ref={sectionRef}
      id="problem"
      style={{
        padding: "100px 24px",
        background: "hsl(210 25% 6%)",
        position: "relative",
        overflow: "hidden",
      }}
    >
      {/* Background glow — purely decorative depth layer */}
      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          top: "50%",
          left: "50%",
          transform: "translate(-50%, -50%)",
          width: "700px",
          height: "350px",
          background: "hsl(15 90% 55% / 0.04)",
          filter: "blur(100px)",
          borderRadius: "50%",
          pointerEvents: "none",
        }}
      />

      <div
        style={{
          maxWidth: "1200px",
          margin: "0 auto",
          position: "relative",
          zIndex: 1,
        }}
      >
        {/* ── Section header ── */}
        <div style={{ maxWidth: "580px", marginBottom: "64px" }}>
          <span
            style={{
              display: "block",
              fontFamily: "DM Sans, Inter, sans-serif",
              fontSize: "11px",
              fontWeight: 800,
              letterSpacing: "0.22em",
              textTransform: "uppercase",
              color: "hsl(15 90% 55%)",
              marginBottom: "20px",
            }}
          >
            {t('problem.label')}
          </span>

          {/* Two separate lines — no inline dash that breaks alignment */}
          <h2
            style={{
              fontFamily: "Merriweather, Georgia, serif",
              fontWeight: 900,
              fontSize: "clamp(28px, 4.2vw, 46px)",
              lineHeight: 1.18,
              letterSpacing: "-0.02em",
              color: "rgba(255,255,255,0.95)",
              marginBottom: "20px",
              margin: "0 0 20px 0",
            }}
          >
            {t('problem.title1')}
            <br />
            <span
              style={{
                color: "hsl(15 90% 55%)",
                fontStyle: "italic",
              }}
            >
              {t('problem.title2')}
            </span>
          </h2>

          <p
            style={{
              fontFamily: "DM Sans, Inter, sans-serif",
              fontSize: "17px",
              lineHeight: 1.72,
              color: "rgba(255,255,255,0.45)",
              fontWeight: 300,
              marginTop: "20px",
            }}
          >
            {t('problem.subtitle')}
          </p>
        </div>

        {/* ── Problem cards grid — 2 columns on desktop ── */}
        <div className="problem-grid">
          {PROBLEMS.map((problem, idx) => {
            const Icon = problem.icon;
            const StatIcon = problem.statIcon;
            return (
              <div
                key={problem.titleKey}
                data-card
                style={{
                  background: "rgba(255,255,255,0.03)",
                  border: "1px solid rgba(255,255,255,0.07)",
                  borderRadius: "18px",
                  padding: "32px",
                  display: "flex",
                  flexDirection: "column",
                  gap: "20px",
                  transition: "background 0.25s, border-color 0.25s",
                  cursor: "default",
                }}
                onMouseEnter={(e) => {
                  (e.currentTarget as HTMLElement).style.background = "rgba(255,255,255,0.06)";
                  (e.currentTarget as HTMLElement).style.borderColor = "hsl(15 90% 55% / 0.18)";
                }}
                onMouseLeave={(e) => {
                  (e.currentTarget as HTMLElement).style.background = "rgba(255,255,255,0.03)";
                  (e.currentTarget as HTMLElement).style.borderColor = "rgba(255,255,255,0.07)";
                }}
              >
                {/* Icon badge */}
                <div
                  style={{
                    width: "48px",
                    height: "48px",
                    borderRadius: "14px",
                    background: "hsl(0 75% 55% / 0.10)",
                    border: "1px solid hsl(0 75% 55% / 0.15)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flexShrink: 0,
                  }}
                >
                  <Icon size={21} style={{ color: "hsl(0 78% 64%)" }} />
                </div>

                {/* Text */}
                <div style={{ flex: 1 }}>
                  <h3
                    style={{
                      fontFamily: "Merriweather, Georgia, serif",
                      fontWeight: 700,
                      fontSize: "17px",
                      color: "rgba(255,255,255,0.90)",
                      marginBottom: "12px",
                      lineHeight: 1.38,
                    }}
                  >
                    {t(problem.titleKey)}
                  </h3>
                  <p
                    style={{
                      fontFamily: "DM Sans, Inter, sans-serif",
                      fontSize: "14.5px",
                      lineHeight: 1.72,
                      color: "rgba(255,255,255,0.40)",
                      fontWeight: 400,
                    }}
                  >
                    {t(problem.bodyKey)}
                  </p>
                </div>

                {/* Impact callout strip */}
                <div
                  style={{
                    paddingTop: "18px",
                    borderTop: "1px solid rgba(255,255,255,0.06)",
                    display: "flex",
                    alignItems: "center",
                    gap: "10px",
                  }}
                >
                  <StatIcon
                    size={13}
                    style={{ color: "hsl(0 78% 64%)", flexShrink: 0 }}
                  />
                  <span
                    style={{
                      fontFamily: "DM Sans, Inter, sans-serif",
                      fontSize: "12.5px",
                      fontWeight: 600,
                      color: "hsl(0 78% 64%)",
                      letterSpacing: "0.02em",
                    }}
                  >
                    {t(problem.statKey)}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <style>{`
        .problem-grid {
          display: grid;
          grid-template-columns: 1fr;
          gap: 20px;
        }
        @media (min-width: 640px) {
          .problem-grid {
            grid-template-columns: 1fr 1fr 1fr 1fr;
          }
        }
      `}</style>
    </section>
  );
}