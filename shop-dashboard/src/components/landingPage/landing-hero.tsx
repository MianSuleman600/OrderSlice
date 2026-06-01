"use client";

import { useEffect, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { useLanguage } from '@/src/lib/i18n/LanguageContext';

export default function LandingHero() {
  const { t } = useLanguage();
  const contentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = contentRef.current;
    if (!el) return;

    const children = Array.from(el.querySelectorAll<HTMLElement>("[data-reveal]"));
    children.forEach((child, i) => {
      child.style.opacity = "0";
      child.style.transform = "translateY(28px)";
      child.style.transition = `opacity 0.75s ease ${i * 0.8}s, transform 0.65s ease ${i * 0.8}s`;
    });

    const id = requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        children.forEach((child) => {
          child.style.opacity = "1";
          child.style.transform = "translateY(0)";
        });
      });
    });

    return () => cancelAnimationFrame(id);
  }, []);

  return (
    <section
      className="relative min-h-[calc(100svh-64px)] md:min-h-[calc(100dvh-72px)] overflow-hidden"
      aria-label="Hero section for pizza shop owners"
    >
      <Image
        src="/landing/pizza.jpeg"
        alt="Pizza shop ready for online orders"
        fill
        className="object-cover"
        priority
        loading="eager"
        quality={68}
        sizes="100vw"
        aria-hidden="true"
      />

      <div
        className="absolute inset-0 z-10"
        style={{
          background:
            "linear-gradient(135deg, rgba(10,5,2,0.88) 0%, rgba(10,5,2,0.72) 50%, rgba(10,5,2,0.35) 100%)",
        }}
        aria-hidden="true"
      />

      <div
        ref={contentRef}
        className="relative z-20 mx-auto flex h-full w-full max-w-screen-xl items-start px-4 pt-8 pb-12 sm:items-center sm:px-6 sm:pt-12 sm:pb-16 md:px-10 md:pt-14 lg:px-16"
      >
        <div className="max-w-[640px] flex flex-col gap-5">
          {/* Badge */}
         

          {/* Headline */}
          <h1
            data-reveal
            className="leading-[1.08]"
            style={{
              fontFamily: "Merriweather, Georgia, serif",
              fontWeight: 900,
              fontSize: "clamp(34px, 5.2vw, 58px)",
              color: "rgba(255,255,255,0.96)",
            }}
          >
            {t('hero.headline')}<br className="hidden sm:block" />
            {t('hero.headline2')}
          </h1>

          

          {/* CTAs */}
          <div data-reveal className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-3 sm:gap-4">
            <Link
              href="/register"
              className={cn(
                "inline-flex w-full sm:w-auto justify-center items-center font-bold text-[14px] uppercase tracking-[0.08em]",
                "bg-primary text-primary-foreground px-9 py-4 rounded-[var(--radius)]",
                "transition-all duration-200 hover:brightness-110 hover:-translate-y-0.5 active:scale-95"
              )}
              style={{ boxShadow: "0 8px 32px hsl(15 90% 55% / 0.40)" }}
            >
              {t('hero.cta')}
            </Link>

            <Link
              href="/pricing"
              className={cn(
                "inline-flex w-full sm:w-auto justify-center items-center font-semibold text-[13px] uppercase tracking-[0.06em]",
                "px-7 py-4 rounded-[var(--radius)] transition-all duration-200 hover:-translate-y-0.5"
              )}
              style={{
                background: "rgba(255,255,255,0.10)",
                border: "1.5px solid rgba(255,255,255,0.24)",
                color: "rgba(255,255,255,0.88)",
              }}
            >
              {t('hero.pricingCta')}
            </Link>

            <Link
              href="#how-it-works"
              className={cn(
                "inline-flex w-full sm:w-auto justify-center items-center font-semibold text-[14px]",
                "px-8 py-4 rounded-[var(--radius)] transition-all duration-200 hover:-translate-y-0.5"
              )}
              style={{
                background: "rgba(255,255,255,0.08)",
                border: "1.5px solid rgba(255,255,255,0.28)",
                color: "rgba(255,255,255,0.90)",
              }}
            >
              {t('hero.secCta')}
            </Link>
          </div>
        </div>
      </div>

      <div className="hidden sm:block absolute bottom-6 left-1/2 -translate-x-1/2 z-20 animate-bounce-slow">
        <ChevronDown size={26} style={{ color: "rgba(255,255,255,0.35)" }} aria-hidden="true" />
      </div>
    </section>
  );
}
