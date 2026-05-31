import Link from 'next/link';
import { LanguageProvider } from '@/src/lib/i18n/LanguageContext';
import LandingHeader from './LandingHeader';
import LandingFooter from './landing-footer';

type ContentSection = {
  title: string;
  paragraphs?: string[];
  bullets?: string[];
};

type StaticContentPageProps = {
  eyebrow: string;
  title: string;
  description: string;
  updatedLabel: string;
  sections: ContentSection[];
  asideTitle: string;
  asideText: string;
  asideCtaLabel: string;
  asideCtaHref: string;
};

export default function StaticContentPage({
  eyebrow,
  title,
  description,
  updatedLabel,
  sections,
  asideTitle,
  asideText,
  asideCtaLabel,
  asideCtaHref,
}: StaticContentPageProps) {
  return (
    <LanguageProvider>
      <LandingHeader />

      <main
        style={{
          background:
            'linear-gradient(180deg, hsl(28 100% 97%) 0%, hsl(0 0% 100%) 16%, hsl(35 40% 98%) 100%)',
          minHeight: 'calc(100vh - 68px)',
        }}
      >
        <section
          style={{
            maxWidth: '1200px',
            margin: '0 auto',
            padding: '72px 24px 96px',
          }}
        >
          <div
            style={{
              maxWidth: '760px',
              marginBottom: '40px',
            }}
          >
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                padding: '8px 14px',
                borderRadius: '999px',
                background: 'hsl(15 100% 97%)',
                border: '1px solid hsl(15 80% 88%)',
                color: 'hsl(15 75% 42%)',
                fontFamily: 'DM Sans, Inter, sans-serif',
                fontSize: '12px',
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: '0.12em',
              }}
            >
              {eyebrow}
            </span>

            <h1
              style={{
                marginTop: '22px',
                fontFamily: 'Merriweather, Georgia, serif',
                fontSize: 'clamp(2.5rem, 5vw, 4.5rem)',
                lineHeight: 1.04,
                letterSpacing: '-0.04em',
                color: 'hsl(210 25% 10%)',
              }}
            >
              {title}
            </h1>

            <p
              style={{
                marginTop: '18px',
                maxWidth: '680px',
                fontFamily: 'DM Sans, Inter, sans-serif',
                fontSize: '18px',
                lineHeight: 1.75,
                color: 'hsl(210 12% 34%)',
              }}
            >
              {description}
            </p>

            <p
              style={{
                marginTop: '18px',
                fontFamily: 'DM Sans, Inter, sans-serif',
                fontSize: '13px',
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: '0.12em',
                color: 'hsl(210 10% 52%)',
              }}
            >
              {updatedLabel}
            </p>
          </div>

          <div className="static-page-grid">
            <article
              style={{
                background: 'rgba(255,255,255,0.88)',
                border: '1px solid hsl(25 32% 89%)',
                borderRadius: '28px',
                padding: '32px',
                boxShadow: '0 24px 60px rgba(53, 38, 24, 0.08)',
                backdropFilter: 'blur(12px)',
              }}
            >
              {sections.map((section) => (
                <section
                  key={section.title}
                  style={{
                    paddingBottom: '28px',
                    marginBottom: '28px',
                    borderBottom: '1px solid hsl(35 25% 91%)',
                  }}
                >
                  <h2
                    style={{
                      fontFamily: 'Merriweather, Georgia, serif',
                      fontSize: '28px',
                      lineHeight: 1.2,
                      color: 'hsl(210 25% 12%)',
                      marginBottom: '14px',
                    }}
                  >
                    {section.title}
                  </h2>

                  {section.paragraphs?.map((paragraph) => (
                    <p
                      key={paragraph}
                      style={{
                        fontFamily: 'DM Sans, Inter, sans-serif',
                        fontSize: '16px',
                        lineHeight: 1.8,
                        color: 'hsl(210 12% 30%)',
                        marginBottom: '14px',
                      }}
                    >
                      {paragraph}
                    </p>
                  ))}

                  {section.bullets ? (
                    <ul
                      style={{
                        margin: '0',
                        paddingLeft: '20px',
                        display: 'grid',
                        gap: '12px',
                      }}
                    >
                      {section.bullets.map((bullet) => (
                        <li
                          key={bullet}
                          style={{
                            fontFamily: 'DM Sans, Inter, sans-serif',
                            fontSize: '16px',
                            lineHeight: 1.8,
                            color: 'hsl(210 12% 30%)',
                          }}
                        >
                          {bullet}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </section>
              ))}
            </article>

            <aside
              style={{
                alignSelf: 'start',
                position: 'sticky',
                top: '96px',
                background: 'hsl(210 25% 8%)',
                borderRadius: '28px',
                padding: '28px',
                color: '#fff',
                boxShadow: '0 24px 60px rgba(10, 15, 20, 0.24)',
              }}
            >
              <span
                style={{
                  display: 'inline-flex',
                  marginBottom: '18px',
                  padding: '7px 12px',
                  borderRadius: '999px',
                  background: 'rgba(255,255,255,0.08)',
                  border: '1px solid rgba(255,255,255,0.1)',
                  fontFamily: 'DM Sans, Inter, sans-serif',
                  fontSize: '12px',
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  letterSpacing: '0.12em',
                  color: 'rgba(255,255,255,0.72)',
                }}
              >
                Need help?
              </span>

              <h2
                style={{
                  fontFamily: 'Merriweather, Georgia, serif',
                  fontSize: '30px',
                  lineHeight: 1.15,
                  marginBottom: '14px',
                }}
              >
                {asideTitle}
              </h2>

              <p
                style={{
                  fontFamily: 'DM Sans, Inter, sans-serif',
                  fontSize: '15px',
                  lineHeight: 1.8,
                  color: 'rgba(255,255,255,0.72)',
                  marginBottom: '22px',
                }}
              >
                {asideText}
              </p>

              <Link
                href={asideCtaHref}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: '100%',
                  padding: '14px 18px',
                  borderRadius: '14px',
                  background: 'hsl(15 90% 55%)',
                  color: '#fff',
                  fontFamily: 'DM Sans, Inter, sans-serif',
                  fontSize: '14px',
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  letterSpacing: '0.08em',
                  boxShadow: '0 12px 32px hsl(15 90% 55% / 0.28)',
                }}
              >
                {asideCtaLabel}
              </Link>
            </aside>
          </div>
        </section>

        <style>{`
          .static-page-grid {
            display: grid;
            gap: 28px;
            grid-template-columns: 1fr;
          }

          .static-page-grid article section:last-child {
            margin-bottom: 0;
            padding-bottom: 0;
            border-bottom: none;
          }

          @media (min-width: 1024px) {
            .static-page-grid {
              grid-template-columns: minmax(0, 1.6fr) minmax(280px, 0.75fr);
              align-items: start;
            }
          }
        `}</style>
      </main>

      <LandingFooter />
    </LanguageProvider>
  );
}
