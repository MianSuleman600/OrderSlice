import type { Metadata } from 'next';
import StaticContentPage from '@/src/components/landingPage/StaticContentPage';

export const metadata: Metadata = {
  title: 'Terms of Service | OrderSlice',
  description:
    'Read the OrderSlice terms governing access to the platform, acceptable use, billing expectations, and service responsibilities.',
};

const sections = [
  {
    title: 'Using the platform',
    paragraphs: [
      'By using OrderSlice, you agree to provide accurate shop information, keep your account credentials secure, and use the platform only for lawful business activity. You are responsible for the content, pricing, offers, and operational policies published for your shop.',
      'We may update or improve features over time. Continued use of the platform after changes take effect means you accept the updated terms.',
    ],
  },
  {
    title: 'Acceptable use',
    bullets: [
      'Do not use the platform to process fraudulent, misleading, or unlawful orders.',
      'Do not attempt to disrupt the service, bypass access controls, or misuse another shop account.',
      'Do not upload content that infringes intellectual property rights or violates applicable law.',
      'Do not represent OrderSlice as the merchant of record for your business.',
    ],
  },
  {
    title: 'Billing and service availability',
    paragraphs: [
      'If your plan includes setup fees, subscriptions, or paid add-ons, those charges must be paid according to the agreed commercial terms. Unless stated otherwise in writing, fees are non-refundable once onboarding or service delivery has started.',
      'We work to keep OrderSlice available and reliable, but no online service is entirely uninterrupted. We may perform maintenance, suspend access for misuse, or limit features where necessary to protect the platform and other merchants.',
    ],
  },
  {
    title: 'Liability and termination',
    paragraphs: [
      'OrderSlice provides software tools for your business operations, but you remain responsible for fulfillment, customer service, taxes, compliance, and the actual products sold through your shop.',
      'We may suspend or terminate accounts that materially violate these terms. You may stop using the service at any time, but outstanding fees and obligations accrued before termination still apply.',
    ],
  },
];

export default function TermsPage() {
  return (
    <StaticContentPage
      eyebrow="Terms of Service"
      title="Clear terms for operating your shop on OrderSlice."
      description="These terms define the responsibilities, limits, and operating expectations for merchants using OrderSlice."
      updatedLabel="Last updated: March 24, 2026"
      sections={sections}
      asideTitle="Need a commercial clarification?"
      asideText="If you want to confirm pricing, onboarding scope, or custom support expectations before signing up, contact us directly."
      asideCtaLabel="Talk to support"
      asideCtaHref="/support"
    />
  );
}
