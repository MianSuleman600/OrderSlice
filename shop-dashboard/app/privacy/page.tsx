import type { Metadata } from 'next';
import StaticContentPage from '@/src/components/landingPage/StaticContentPage';

export const metadata: Metadata = {
  title: 'Privacy Policy | OrderSlice',
  description:
    'Learn how OrderSlice collects, uses, and protects information for pizza shops and their customers in Pakistan.',
};

const sections = [
  {
    title: 'Information we collect',
    paragraphs: [
      'OrderSlice collects the information needed to set up and operate your online ordering system. This can include shop details, owner contact information, menu data, order history, customer contact details, and payment-related references shared through connected payment flows.',
      'We may also collect technical usage information such as browser type, device details, IP address, and activity logs so we can secure the platform, diagnose issues, and improve performance.',
    ],
  },
  {
    title: 'How we use information',
    bullets: [
      'To create and manage your shop account and storefront.',
      'To process customer orders and route them to your dashboard in real time.',
      'To support onboarding, troubleshooting, and service communication.',
      'To improve reliability, measure feature usage, and prevent fraud or misuse.',
    ],
  },
  {
    title: 'Sharing and storage',
    paragraphs: [
      'We do not sell your data. Information may be shared with trusted service providers only when required to host the platform, store content, send operational messages, or support payment and delivery workflows.',
      'We retain information for as long as needed to provide the service, comply with legal obligations, resolve disputes, and maintain business records. When data is no longer needed, we aim to delete or anonymize it within a reasonable period.',
    ],
  },
  {
    title: 'Your choices',
    paragraphs: [
      'Shop owners can request updates or corrections to account information by contacting our support team. If you want to close your account or request deletion of business data, contact us and we will review the request based on operational and legal requirements.',
      'You are responsible for ensuring that any customer-facing notices or consent language required for your own business operations are presented to your customers where applicable.',
    ],
  },
];

export default function PrivacyPage() {
  return (
    <StaticContentPage
      eyebrow="Privacy Policy"
      title="Privacy that respects how local shops actually operate."
      description="This policy explains what information OrderSlice collects, how we use it, and the choices available to shop owners using the platform."
      updatedLabel="Last updated: March 24, 2026"
      sections={sections}
      asideTitle="Questions about data handling?"
      asideText="If you need clarification on what we store, how long we retain it, or how to request an update, our support team can help."
      asideCtaLabel="Contact support"
      asideCtaHref="/support"
    />
  );
}
