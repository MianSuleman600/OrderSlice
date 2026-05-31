"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { useLanguage } from '@/src/lib/i18n/LanguageContext';
import LanguageSwitcher from '@/src/components/LanguageSwitcher';

const NAV_LINKS = [
  { key: "nav.dashboard",  href: "#dashboard"    },
  { key: "nav.features",   href: "#features"     },
  { key: "nav.howItWorks", href: "#how-it-works" },
  { key: "nav.getAccess",  href: "#access"       },
];

export default function LandingHeader() {
  const { t } = useLanguage();
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isAuthRoute =
    pathname.endsWith("/login") ||
    pathname.endsWith("/register") ||
    pathname.endsWith("/forgot-password") ||
    pathname.endsWith("/verify");

  return (
    <header
      style={{
        position: "sticky",
        top: 0,
        left: 0,
        right: 0,
        zIndex: 50,
        background: "#fff",
        borderBottom: "1px solid hsl(214 20% 91%)",
      }}
    >
      <div
        style={{
          maxWidth: "1280px",
          margin: "0 auto",
          height: "68px",
          padding: "0 24px",
          display: "grid",
          gridTemplateColumns: "1fr auto 1fr",
          alignItems: "center",
        }}
      >
        {/* Column 1 — Logo (left-aligned) */}
        <div style={{ display: "flex", alignItems: "center" }}>
          <Link href="/" style={{ textDecoration: "none", outline: "none" }}>
            <span
              style={{
                fontFamily: "Merriweather, Georgia, serif",
                fontWeight: 900,
                fontSize: "22px",
                color: "hsl(210 25% 8%)",
                letterSpacing: "-0.01em",
                lineHeight: 1,
              }}
            >
              Order
              <span style={{ color: "hsl(15 90% 52%)" }}>Slice</span>
            </span>
          </Link>
        </div>

        {/* Column 2 — Nav links (perfectly centred) */}
        {!isAuthRoute && (
          <nav className="header-nav">
            {NAV_LINKS.map((link) => (
              <a
                key={link.key}
                href={link.href}
                className="header-nav-link"
              >
                {t(link.key)}
              </a>
            ))}
          </nav>
        )}

        {/* Column 3 — CTA (right-aligned) */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "flex-end",
            gap: "10px",
          }}
        >
          {!isAuthRoute ? (
            <>
              <LanguageSwitcher />
              <Link
                href="/register"
                className="header-cta"
              >
                {t('nav.registerShop')}
              </Link>

              {/* Mobile hamburger — only visible below lg */}
              <button
                type="button"
                onClick={() => setMobileOpen((v) => !v)}
                aria-label={mobileOpen ? "Close menu" : "Open menu"}
                aria-expanded={mobileOpen}
                className="header-hamburger"
              >
                {mobileOpen ? <X size={20} /> : <Menu size={20} />}
              </button>
            </>
          ) : (
            <Link
              href="/"
              style={{
                fontFamily: "DM Sans, Inter, sans-serif",
                fontSize: "14px",
                fontWeight: 500,
                color: "hsl(210 10% 45%)",
                textDecoration: "none",
              }}
            >
              {t('nav.backToSite')}
            </Link>
          )}
        </div>
      </div>

      {/* ── Mobile drawer ── */}
      {!isAuthRoute && mobileOpen && (
        <div
          style={{
            borderTop: "1px solid hsl(214 20% 91%)",
            background: "#fff",
            padding: "16px 24px 24px",
          }}
        >
          <nav style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
            {NAV_LINKS.map((link) => (
              <a
                key={link.key}
                href={link.href}
                onClick={() => setMobileOpen(false)}
                style={{
                  fontFamily: "DM Sans, Inter, sans-serif",
                  fontSize: "15px",
                  fontWeight: 500,
                  color: "hsl(210 20% 20%)",
                  textDecoration: "none",
                  padding: "12px 0",
                  borderBottom: "1px solid hsl(214 20% 94%)",
                  display: "block",
                }}
              >
                {t(link.key)}
              </a>
            ))}

            <Link
              href="/register"
              onClick={() => setMobileOpen(false)}
              style={{
                marginTop: "14px",
                display: "flex",
                justifyContent: "center",
                fontFamily: "DM Sans, Inter, sans-serif",
                fontWeight: 700,
                fontSize: "14px",
                textTransform: "uppercase",
                letterSpacing: "0.07em",
                color: "#fff",
                background: "hsl(15 90% 52%)",
                textDecoration: "none",
                padding: "13px 20px",
                borderRadius: "10px",
                boxShadow: "0 4px 14px hsl(15 90% 52% / 0.28)",
              }}
            >
              {t('nav.registerShop')}
            </Link>
          </nav>
        </div>
      )}

      <style>{`
        /* Desktop nav — hidden on mobile */
        .header-nav {
          display: none;
          align-items: center;
          gap: 4px;
        }
        @media (min-width: 1024px) {
          .header-nav { display: flex; }
        }

        .header-nav-link {
          font-family: DM Sans, Inter, sans-serif;
          font-size: 14.5px;
          font-weight: 500;
          color: hsl(210 12% 38%);
          text-decoration: none;
          padding: 8px 14px;
          border-radius: 8px;
          transition: color 0.15s, background 0.15s;
          white-space: nowrap;
        }
        .header-nav-link:hover {
          color: hsl(210 25% 8%);
          background: hsl(25 30% 95%);
        }

        /* Desktop CTA — hidden on very small screens */
        .header-cta {
          display: none;
          font-family: DM Sans, Inter, sans-serif;
          font-size: 13.5px;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.07em;
          color: #fff;
          background: hsl(15 90% 52%);
          text-decoration: none;
          padding: 10px 20px;
          border-radius: 9px;
          box-shadow: 0 4px 14px hsl(15 90% 52% / 0.28);
          transition: box-shadow 0.15s, transform 0.15s;
          white-space: nowrap;
        }
        @media (min-width: 480px) {
          .header-cta { display: inline-flex; align-items: center; }
        }
        .header-cta:hover {
          box-shadow: 0 6px 20px hsl(15 90% 52% / 0.38);
          transform: translateY(-1px);
        }

        /* Hamburger — only on mobile */
        .header-hamburger {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 40px;
          height: 40px;
          border-radius: 8px;
          border: 1px solid hsl(214 20% 90%);
          background: transparent;
          cursor: pointer;
          color: hsl(210 20% 25%);
          transition: background 0.15s;
        }
        .header-hamburger:hover {
          background: hsl(214 20% 96%);
        }
        @media (min-width: 1024px) {
          .header-hamburger { display: none; }
        }
      `}</style>
    </header>
  );
}