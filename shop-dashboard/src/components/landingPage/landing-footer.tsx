// landing-footer.tsx
"use client"
import Link from "next/link";
import { usePathname } from "next/navigation";
import { MapPin } from "lucide-react";
import { useLanguage } from '@/src/lib/i18n/LanguageContext';
import LanguageSwitcher from '@/src/components/LanguageSwitcher';

const LINKS = {
  product: [
    { key: "footer.product.dashboard", hash: "dashboard" },
    { key: "footer.product.features", hash: "features" },
    { key: "footer.product.pricing", href: "/pricing" },
    { key: "nav.howItWorks", hash: "how-it-works" },
  ],
  company: [
    { key: "nav.registerShop", hash: "access" },
    { key: "nav.backToSite", href: "/login" },
    { key: "footer.support.privacy", href: "/privacy" },
    { key: "footer.support.terms", href: "/terms" },
    { key: "footer.support.help", href: "/support" },
  ],
};

function linkHref(link: { href?: string; hash?: string }, pathname: string) {
  if (link.href) return link.href;
  const isHome = pathname === '/';
  return isHome ? `#${link.hash}` : `/#${link.hash}`;
}

export default function LandingFooter() {
  const { t } = useLanguage();
  const pathname = usePathname();
  const year = new Date().getFullYear();

  return (
    <footer
      style={{
        background: "hsl(210 25% 5%)",
        borderTop: "1px solid rgba(255,255,255,0.06)",
      }}
    >
      {/* â”€â”€ Main grid â”€â”€ */}
      <div className="footer-main-grid">
        {/* Brand column */}
        <div>
          <Link
            href="/"
            style={{ textDecoration: "none", display: "inline-block", marginBottom: "20px" }}
          >
            <span
              style={{
                fontFamily: "Merriweather, Georgia, serif",
                fontWeight: 900,
                fontSize: "24px",
                color: "#fff",
                letterSpacing: "-0.01em",
              }}
            >
              Order
              <span style={{ color: "hsl(15 90% 55%)" }}>Slice</span>
            </span>
          </Link>

          <p
            style={{
              fontFamily: "DM Sans, Inter, sans-serif",
              fontSize: "14px",
              lineHeight: 1.75,
              color: "rgba(255,255,255,0.36)",
              marginBottom: "28px",
              maxWidth: "280px",
            }}
          >
            {t('footer.tagline')}
          </p>

          {/* Location tag */}
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "7px",
              padding: "8px 14px",
              borderRadius: "8px",
              background: "rgba(255,255,255,0.04)",
              border: "1px solid rgba(255,255,255,0.07)",
              marginBottom: "16px",
            }}
          >
            <MapPin size={13} style={{ color: "hsl(15 90% 55%)", flexShrink: 0 }} />
            <span
              style={{
                fontFamily: "DM Sans, Inter, sans-serif",
                fontSize: "12.5px",
                fontWeight: 500,
                color: "rgba(255,255,255,0.42)",
              }}
            >
              {t('footer.location')}
            </span>
          </div>

          {/* WhatsApp CTA */}
          <div>
            <a
              href="https://wa.me/923407717202"
              target="_blank"
              rel="noopener noreferrer"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "8px",
                padding: "10px 18px",
                borderRadius: "10px",
                background: "hsl(120 60% 38% / 0.10)",
                border: "1px solid hsl(120 60% 38% / 0.22)",
                textDecoration: "none",
                transition: "background 0.15s, border-color 0.15s",
              }}
              onMouseEnter={(e) => {
                (e.currentTarget as HTMLElement).style.background = "hsl(120 60% 38% / 0.18)";
                (e.currentTarget as HTMLElement).style.borderColor = "hsl(120 60% 38% / 0.35)";
              }}
              onMouseLeave={(e) => {
                (e.currentTarget as HTMLElement).style.background = "hsl(120 60% 38% / 0.10)";
                (e.currentTarget as HTMLElement).style.borderColor = "hsl(120 60% 38% / 0.22)";
              }}
            >
              {/* WhatsApp SVG icon */}
              <svg viewBox="0 0 24 24" width="16" height="16" fill="hsl(120 60% 52%)">
                <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
              </svg>
              <span
                style={{
                  fontFamily: "DM Sans, Inter, sans-serif",
                  fontSize: "13px",
                  fontWeight: 600,
                  color: "hsl(120 60% 55%)",
                }}
              >
                {t('footer.whatsapp')}
              </span>
            </a>
          </div>
        </div>

        {/* Product links */}
        <div>
          <span
            style={{
              display: "block",
              fontFamily: "DM Sans, Inter, sans-serif",
              fontSize: "11px",
              fontWeight: 800,
              textTransform: "uppercase",
              letterSpacing: "0.16em",
              color: "rgba(255,255,255,0.22)",
              marginBottom: "20px",
            }}
          >
            {t('footer.product')}
          </span>
          <nav style={{ display: "flex", flexDirection: "column", gap: "13px" }}>
            {LINKS.product.map((link) => (
              <a
                key={link.key}
                href={linkHref(link, pathname)}
                style={{
                  fontFamily: "DM Sans, Inter, sans-serif",
                  fontSize: "14px",
                  color: "rgba(255,255,255,0.42)",
                  textDecoration: "none",
                  transition: "color 0.15s",
                }}
                onMouseEnter={(e) => ((e.target as HTMLElement).style.color = "rgba(255,255,255,0.80)")}
                onMouseLeave={(e) => ((e.target as HTMLElement).style.color = "rgba(255,255,255,0.42)")}
              >
                {t(link.key)}
              </a>
            ))}
          </nav>
        </div>

        {/* Company links */}
        <div>
          <span
            style={{
              display: "block",
              fontFamily: "DM Sans, Inter, sans-serif",
              fontSize: "11px",
              fontWeight: 800,
              textTransform: "uppercase",
              letterSpacing: "0.16em",
              color: "rgba(255,255,255,0.22)",
              marginBottom: "20px",
            }}
          >
            {t('footer.company')}
          </span>
          <nav style={{ display: "flex", flexDirection: "column", gap: "13px" }}>
            {LINKS.company.map((link) => {
              const href = linkHref(link, pathname);
              if (link.href) {
                return (
                  <Link key={link.key} href={href} style={{
                    fontFamily: "DM Sans, Inter, sans-serif",
                    fontSize: "14px",
                    color: "rgba(255,255,255,0.42)",
                    textDecoration: "none",
                    transition: "color 0.15s",
                  }}
                    onMouseEnter={(e) => ((e.target as HTMLElement).style.color = "rgba(255,255,255,0.80)")}
                    onMouseLeave={(e) => ((e.target as HTMLElement).style.color = "rgba(255,255,255,0.42)")}
                  >
                    {t(link.key)}
                  </Link>
                );
              }
              return (
                <a key={link.key} href={href} style={{
                  fontFamily: "DM Sans, Inter, sans-serif",
                  fontSize: "14px",
                  color: "rgba(255,255,255,0.42)",
                  textDecoration: "none",
                  transition: "color 0.15s",
                }}
                  onMouseEnter={(e) => ((e.target as HTMLElement).style.color = "rgba(255,255,255,0.80)")}
                  onMouseLeave={(e) => ((e.target as HTMLElement).style.color = "rgba(255,255,255,0.42)")}
                >
                  {t(link.key)}
                </a>
              );
            })}
          </nav>
        </div>

        {/* Contact */}
        <div>
          <span
            style={{
              display: "block",
              fontFamily: "DM Sans, Inter, sans-serif",
              fontSize: "11px",
              fontWeight: 800,
              textTransform: "uppercase",
              letterSpacing: "0.16em",
              color: "rgba(255,255,255,0.22)",
              marginBottom: "20px",
            }}
          >
            {t('footer.support')}
          </span>
          <a
            href="mailto:hello@orderslice.pk"
            style={{
              fontFamily: "DM Sans, Inter, sans-serif",
              fontSize: "14px",
              color: "rgba(255,255,255,0.42)",
              textDecoration: "none",
              display: "block",
              marginBottom: "10px",
              transition: "color 0.15s",
            }}
            onMouseEnter={(e) => ((e.target as HTMLElement).style.color = "rgba(255,255,255,0.80)")}
            onMouseLeave={(e) => ((e.target as HTMLElement).style.color = "rgba(255,255,255,0.42)")}
          >
            hello@orderslice.pk
          </a>
         
        </div>
      </div>

      {/* â”€â”€ Bottom bar â”€â”€ */}
      <div
        style={{
          borderTop: "1px solid rgba(255,255,255,0.05)",
          padding: "22px 24px",
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "12px",
          maxWidth: "1200px",
          margin: "0 auto",
        }}
      >
        <p
          style={{
            fontFamily: "DM Sans, Inter, sans-serif",
            fontSize: "13px",
            color: "rgba(255,255,255,0.18)",
          }}
        >
          {t('footer.copyright')}
        </p>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "6px",
          }}
        >
          <LanguageSwitcher />
        </div>
      </div>

      <style>{`
        .footer-main-grid {
          max-width: 1200px;
          margin: 0 auto;
          padding: 64px 24px 48px;
          display: grid;
          grid-template-columns: 1fr;
          gap: 48px;
          border-bottom: 1px solid rgba(255,255,255,0.05);
        }
        @media (min-width: 640px) {
          .footer-main-grid {
            grid-template-columns: 1fr 1fr;
          }
        }
        @media (min-width: 1024px) {
          .footer-main-grid {
            grid-template-columns: 2fr 1fr 1fr 1fr;
            gap: 40px;
          }
        }
      `}</style>
    </footer>
  );
}

