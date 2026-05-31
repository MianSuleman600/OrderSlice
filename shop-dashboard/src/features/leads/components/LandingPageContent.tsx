import { Suspense } from 'react';
import { LanguageProvider } from '@/src/lib/i18n/LanguageContext';
import LandingHeader from '@/src/components/landingPage/LandingHeader';
import LandingHero from '@/src/components/landingPage/landing-hero';
import LandingTrustBar from '@/src/components/landingPage/landing-trust-bar';
import LandingProblemSection from '@/src/components/landingPage/landing-problem-section';
import LandingDashboardFeatures from '@/src/components/landingPage/landing-dashboard-features';
import LandingPwaSection from '@/src/components/landingPage/landing-pwa-section';
import LandingHowItWorks from '@/src/components/landingPage/landing-how-it-works';
import LandingEarlyAccess from '@/src/components/landingPage/landing-early-access';
import LandingFooter from '@/src/components/landingPage/landing-footer';
import LandingProfitBoost from '@/src/components/landingPage/landing-profit-boost';
import { SuspenseFallback } from '@/components/ui/loading';

export default function LandingPageContent() {
  return (
    <LanguageProvider>
      <LandingHeader />

      <main>
        <Suspense
          fallback={
            <SuspenseFallback
              minHeightClassName="h-96"
              className="rounded-xl bg-gray-100"
            />
          }
        >
          <LandingHero />
        </Suspense>
        <LandingTrustBar />
        <LandingProblemSection />
        <LandingProfitBoost />
        <LandingDashboardFeatures />
        <LandingPwaSection />
        <LandingHowItWorks />
        <LandingEarlyAccess />
      </main>

      <LandingFooter />
    </LanguageProvider>
  );
}
