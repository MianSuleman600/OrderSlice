"use client";

import { useLanguage } from '@/src/lib/i18n/LanguageContext';
import { useCountUp } from '@/src/hooks/useCountUp';

interface StatConfig {
  number: number;
  suffix: string;
  prefix?: string;
  decimals?: number;
  labelKey: string;
}

const STATS: StatConfig[] = [
  { number: 5, suffix: '+', labelKey: "trust.shops" },
  { number: 1000, suffix: '+', labelKey: "trust.orders" },
  { number: 12, suffix: 'M+', prefix: 'PKR ', decimals: 1, labelKey: "trust.payments" },
  { number: 99.5, suffix: '%', decimals: 1, labelKey: "trust.uptime" },
];

function AnimatedStat({ config }: { config: StatConfig }) {
  const { ref, displayValue } = useCountUp({
    end: config.number,
    suffix: config.suffix,
    prefix: config.prefix || '',
    decimals: config.decimals || 0,
    duration: 2200,
  });
  const { t } = useLanguage();

  return (
    <div
      style={{
        textAlign: "center",
        padding: "16px 24px",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: "4px",
      }}
    >
      <span
        ref={ref}
        style={{
          fontFamily: "Merriweather, Georgia, serif",
          fontWeight: 900,
          fontSize: "clamp(28px, 3vw, 38px)",
          color: "hsl(15 90% 52%)",
          lineHeight: 1,
          letterSpacing: "-0.02em",
        }}
      >
        {displayValue}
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
        {t(config.labelKey)}
      </span>
    </div>
  );
}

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
      <div className="trust-bar-grid">
        {STATS.map((stat) => (
          <div key={stat.labelKey} className="trust-bar-cell">
            <AnimatedStat config={stat} />
          </div>
        ))}
      </div>

      <style>{`
        .trust-bar-grid {
          max-width: 1100px;
          margin: 0 auto;
          display: grid;
          grid-template-columns: repeat(4, 1fr);
        }
        .trust-bar-cell {
          border-right: 1px solid hsl(15 20% 92%);
        }
        .trust-bar-cell:last-child {
          border-right: none;
        }
        @media (max-width: 768px) {
          .trust-bar-grid {
            grid-template-columns: repeat(2, 1fr);
          }
          .trust-bar-cell:nth-child(even) {
            border-right: none;
          }
          .trust-bar-cell:nth-child(1),
          .trust-bar-cell:nth-child(2) {
            border-bottom: 1px solid hsl(15 20% 92%);
          }
        }
        @media (max-width: 480px) {
          .trust-bar-grid {
            grid-template-columns: 1fr;
          }
          .trust-bar-cell {
            border-right: none;
            border-bottom: 1px solid hsl(15 20% 92%);
          }
          .trust-bar-cell:last-child {
            border-bottom: none;
          }
        }
      `}</style>
    </section>
  );
}