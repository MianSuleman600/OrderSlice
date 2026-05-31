"use client";

import { useLanguage } from '@/src/lib/i18n/LanguageContext';

const STATS = [
  { num: "5+", labelKey: "trust.shops" },
  { num: "500+", labelKey: "trust.orders" },
  { num: "PKR 1.2M+", labelKey: "trust.payments" },
  { num: "99.5%", labelKey: "trust.uptime" },
];

export default function LandingTrustBar() {
  const { t } = useLanguage();
  return (
    <section
      style={{
        background: "#fff",
        borderBottom: "1px solid hsl(15 20% 92%)",
        padding: "40px 24px",
      }}
    >
      <div
        style={{
          maxWidth: "1100px",
          margin: "0 auto",
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "center",
          gap: "0",
        }}
      >
        {STATS.map((stat, i) => (
          <div
            key={stat.labelKey}
            style={{
              flex: "1 1 180px",
              textAlign: "center",
              padding: "16px 32px",
              borderRight: i < STATS.length - 1 ? "1px solid hsl(15 20% 92%)" : "none",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: "4px",
            }}
          >
            <span
              style={{
                fontFamily: "Merriweather, Georgia, serif",
                fontWeight: 900,
                fontSize: "clamp(28px, 3vw, 38px)",
                color: "hsl(15 90% 52%)",
                lineHeight: 1,
                letterSpacing: "-0.02em",
              }}
            >
              {stat.num}
            </span>
            <span
              style={{
                fontFamily: "DM Sans, Inter, sans-serif",
                fontWeight: 700,
                fontSize: "13px",
                color: "hsl(210 20% 15%)",
                textTransform: "uppercase",
                letterSpacing: "0.06em",
                marginTop: "4px",
              }}
            >
              {t(stat.labelKey)}
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}