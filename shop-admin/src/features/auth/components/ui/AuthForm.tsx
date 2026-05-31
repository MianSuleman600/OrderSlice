'use client';

import Link from 'next/link';
import React from 'react';
import { cn } from '@/lib/utils';
import { LoadingSpinner } from '@/components/ui/loading';

interface AuthFormProps {
  title: string;
  subtitle?: string | React.ReactNode;
  children: React.ReactNode;
  onSubmit: (e: React.FormEvent) => void;
  isSubmitting: boolean;
  submitText: string;
  loadingText: string;
  footer?: React.ReactNode;
  className?: string;
}

const T = {
  bg: 'var(--color-tertiary)',
  card: 'var(--color-card)',
  border: 'var(--color-border)',
  primary: 'var(--color-primary)',
  primaryFg: 'var(--color-primary-foreground)',
  foreground: 'var(--color-foreground)',
  muted: 'var(--color-muted-foreground)',
  accent: 'var(--color-accent)',
} as const;

export const AuthForm: React.FC<AuthFormProps> = ({
  title,
  subtitle,
  children,
  onSubmit,
  isSubmitting,
  submitText,
  loadingText,
  footer,
  className,
}) => {
  return (
    <>
      <style>{`
        @keyframes card-rise {
          from { opacity: 0; transform: translateY(24px) scale(0.98); }
          to   { opacity: 1; transform: translateY(0) scale(1); }
        }
        @keyframes fade-up {
          from { opacity: 0; transform: translateY(12px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        .auth-card-rise { animation: card-rise 0.6s cubic-bezier(0.16,1,0.3,1) both; }
        .auth-fade-up-1 { animation: fade-up 0.5s ease-out 0.10s both; }
        .auth-fade-up-2 { animation: fade-up 0.5s ease-out 0.20s both; }
        .auth-fade-up-3 { animation: fade-up 0.5s ease-out 0.30s both; }
        .auth-fade-up-4 { animation: fade-up 0.5s ease-out 0.40s both; }

        .auth-submit-btn {
          position: relative;
          overflow: hidden;
          cursor: pointer;
          transition: box-shadow 0.25s, transform 0.12s, opacity 0.2s;
          border: none;
        }
        .auth-submit-btn:not(:disabled):hover {
          box-shadow: 0 10px 26px color-mix(in srgb, var(--color-primary) 34%, transparent);
          transform: translateY(-1px);
        }
        .auth-submit-btn:not(:disabled):active {
          transform: scale(0.98);
        }
        .auth-submit-btn:disabled {
          opacity: 0.55;
          cursor: not-allowed;
        }

        input:-webkit-autofill,
        input:-webkit-autofill:hover,
        input:-webkit-autofill:focus {
          -webkit-box-shadow: 0 0 0 1000px var(--color-muted) inset !important;
          -webkit-text-fill-color: var(--color-foreground) !important;
          border-color: var(--color-primary) !important;
        }
      `}</style>

      <div
        style={{
          minHeight: '100dvh',
          width: '100%',
          background: T.bg,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 'clamp(16px, 3vw, 32px) 16px',
          boxSizing: 'border-box',
          position: 'relative',
          overflow: 'hidden',
        }}
      >
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            top: '35%',
            left: '50%',
            transform: 'translate(-50%, -50%)',
            width: 'min(640px, 90vw)',
            height: 'min(420px, 60vw)',
            background:
              'radial-gradient(ellipse, color-mix(in srgb, var(--color-primary) 14%, transparent) 0%, transparent 68%)',
            filter: 'blur(28px)',
            pointerEvents: 'none',
          }}
        />

        <Link
          href="/"
          aria-label="Go to dashboard root"
          style={{
            position: 'absolute',
            top: 'clamp(14px, 3vw, 28px)',
            left: 'clamp(14px, 3vw, 28px)',
            fontFamily: 'Merriweather, Georgia, serif',
            fontWeight: 700,
            fontSize: 'clamp(15px, 2.2vw, 18px)',
            color: T.foreground,
            userSelect: 'none',
            letterSpacing: '-0.01em',
            lineHeight: 1.1,
            textDecoration: 'none',
            zIndex: 20,
          }}
        >
          Order<span style={{ color: T.primary }}>Slice</span>
        </Link>

        <div
          style={{
            position: 'absolute',
            top: 'clamp(16px, 3vw, 32px)',
            right: 'clamp(14px, 3vw, 28px)',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <span
            style={{
              display: 'inline-block',
              width: 7,
              height: 7,
              borderRadius: '50%',
              background: T.accent,
              boxShadow: '0 0 8px color-mix(in srgb, var(--color-accent) 60%, transparent)',
            }}
          />
          <span
            style={{
              fontFamily: 'Inter, sans-serif',
              fontSize: 10,
              fontWeight: 700,
              textTransform: 'uppercase',
              letterSpacing: '0.22em',
              color: T.muted,
              opacity: 0.9,
            }}
          >
            Secure Portal
          </span>
        </div>

        <div
          className={cn('auth-card-rise', className)}
          style={{
            position: 'relative',
            width: '100%',
            maxWidth: 456,
            zIndex: 10,
          }}
        >
          <div
            aria-hidden="true"
            style={{
              position: 'absolute',
              inset: -1,
              borderRadius: '24px',
              background:
                'linear-gradient(135deg, color-mix(in srgb, var(--color-primary) 18%, transparent) 0%, transparent 55%, color-mix(in srgb, var(--color-primary) 8%, transparent) 100%)',
              pointerEvents: 'none',
            }}
          />

          <div
            style={{
              position: 'relative',
              background: T.card,
              border: `1px solid ${T.border}`,
              borderRadius: '22px',
              padding: '40px 36px 36px',
              boxShadow: '0 18px 42px color-mix(in srgb, var(--color-foreground) 12%, transparent)',
              overflow: 'hidden',
            }}
          >
            <div
              aria-hidden="true"
              style={{
                position: 'absolute',
                top: 0,
                left: '18%',
                right: '18%',
                height: 1,
                background: `linear-gradient(90deg, transparent, ${T.primary}, transparent)`,
                opacity: 0.45,
              }}
            />

            <div className="auth-fade-up-1" style={{ textAlign: 'center', marginBottom: 28 }}>
              <h1
                style={{
                  fontFamily: 'Merriweather, Georgia, serif',
                  fontWeight: 900,
                  fontSize: 'clamp(1.55rem, 5vw, 2rem)',
                  letterSpacing: '-0.02em',
                  color: T.foreground,
                  lineHeight: 1.1,
                  margin: '0 0 10px',
                }}
              >
                {title}
              </h1>

              {subtitle && (
                <p
                  style={{
                    fontFamily: 'Inter, sans-serif',
                    fontSize: 13,
                    fontWeight: 400,
                    color: T.muted,
                    lineHeight: 1.6,
                    margin: 0,
                  }}
                >
                  {subtitle}
                </p>
              )}
            </div>

            <div
              style={{
                height: 1,
                marginBottom: 26,
                background:
                  'linear-gradient(90deg, transparent, color-mix(in srgb, var(--color-primary) 25%, transparent), transparent)',
              }}
            />

            <form onSubmit={onSubmit}>
              <div className="auth-fade-up-2">{children}</div>

              <div className="auth-fade-up-3" style={{ marginTop: 22 }}>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="auth-submit-btn"
                  style={{
                    width: '100%',
                    height: 52,
                    background: isSubmitting
                      ? 'color-mix(in srgb, var(--color-primary) 45%, white)'
                      : T.primary,
                    borderRadius: 14,
                    color: T.primaryFg,
                    fontFamily: 'Inter, sans-serif',
                    fontWeight: 700,
                    fontSize: 12,
                    letterSpacing: '0.12em',
                    textTransform: 'uppercase',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 8,
                    boxShadow: '0 6px 20px color-mix(in srgb, var(--color-primary) 28%, transparent)',
                  }}
                >
                  {isSubmitting ? (
                    <>
                      <LoadingSpinner size="sm" className="h-[15px] w-[15px]" />
                      <span>{loadingText}</span>
                    </>
                  ) : (
                    submitText
                  )}
                </button>
              </div>
            </form>

            {footer && (
              <div
                className="auth-fade-up-4"
                style={{
                  marginTop: 22,
                  paddingTop: 20,
                  borderTop: `1px solid ${T.border}`,
                }}
              >
                {footer}
              </div>
            )}
          </div>
        </div>

        <p
          style={{
            position: 'absolute',
            bottom: 18,
            left: 0,
            right: 0,
            textAlign: 'center',
            fontFamily: 'Inter, sans-serif',
            fontSize: 10,
            fontWeight: 600,
            letterSpacing: '0.22em',
            textTransform: 'uppercase',
            color: T.muted,
            opacity: 0.9,
            margin: 0,
          }}
        >
          Copyright {new Date().getFullYear()} OrderSlice. All rights reserved.
        </p>
      </div>
    </>
  );
};
