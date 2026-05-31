import type { Metadata } from 'next';
import StaticContentPage from '@/src/components/landingPage/StaticContentPage';

export const metadata: Metadata = {
  title: 'Support | OrderSlice',
  description:
    'Get help with onboarding, menu updates, orders, and account questions for your OrderSlice shop.',
};

const sections = [
  {
    title: 'How to reach us',
    paragraphs: [
      'For setup help, account questions, or urgent order-flow issues, contact the OrderSlice team by email at hello@orderslice.pk. Include your shop name, the issue you are facing, and any screenshots that help explain the problem.',
      'If your shop uses WhatsApp as the fastest operating channel, you can also reach us using the support link in the footer for faster coordination during onboarding and early launch periods.',
    ],
  },
  {
    title: 'What we can help with',
    bullets: [
      'New shop onboarding and storefront setup.',
      'Menu changes, banner updates, and dashboard guidance.',
      'Order delivery issues, payment-flow questions, and account access problems.',
      'General product feedback and feature requests.',
    ],
  },
  {
    title: 'Best way to report an issue',
    paragraphs: [
      'When reporting a bug, include the exact page where it happened, what action you took, what you expected to happen, and what happened instead. If possible, add the approximate time of the issue and the device you were using.',
      'Clear reports shorten turnaround time because they let us reproduce the problem without back-and-forth guessing.',
    ],
  },
  {
    title: 'Response expectations',
    paragraphs: [
      'Support response times can vary by issue severity and rollout stage. Operational issues that block ordering or merchant access are prioritized ahead of general product questions and enhancement requests.',
      'For planned launches or onboarding deadlines, contact us early so we can coordinate setup and testing in advance.',
    ],
  },
];

export default function SupportPage() {
  return (
    <StaticContentPage
      eyebrow="Support"
      title="Support for launches, orders, and day-to-day shop operations."
      description="Use this page to contact OrderSlice for onboarding help, technical issues, and account-related questions."
      updatedLabel="Last updated: March 24, 2026"
      sections={sections}
      asideTitle="Prefer direct contact?"
      asideText="Email us at hello@orderslice.pk and include your shop name, issue summary, and any screenshots that help us reproduce the problem."
      asideCtaLabel="Email hello@orderslice.pk"
      asideCtaHref="mailto:hello@orderslice.pk"
    />
  );
}
