import type { Metadata } from 'next';
import { Shield } from 'lucide-react';
import CustomerNavbar from '@/src/layouts/CustomerNavbar';
import CustomerFooter from '@/src/layouts/CustomerFooter';
import MobileBottomNav from '@/src/layouts/MobileBottomNav';

export const metadata: Metadata = {
  title: 'Privacy Policy | OrderSlice',
  description: 'Learn how OrderSlice collects, uses, and protects your information.',
};

const sections = [
  {
    title: 'Information we collect',
    content: [
      'OrderSlice collects the information needed to process your orders and improve your experience. This includes your name, phone number, email address, delivery address, order history, and payment-related references.',
      'We also collect technical information such as browser type, device details, IP address, and usage patterns to help secure the platform and improve performance.',
    ],
  },
  {
    title: 'How we use your information',
    bullets: [
      'To process and deliver your food orders from local shops.',
      'To send order status updates and delivery notifications.',
      'To recommend shops and deals based on your preferences.',
      'To improve our service and fix technical issues.',
      'To prevent fraud and ensure platform security.',
    ],
  },
  {
    title: 'Information sharing',
    content: [
      'We share your order details (name, phone, address) with the shop you are ordering from so they can fulfill your order. We do not sell your personal information to third parties.',
      'We may share data with trusted service providers who help us operate the platform, process payments, or send notifications — only as needed to provide the service.',
    ],
  },
  {
    title: 'Your choices',
    content: [
      'You can view and update your profile information, manage notification preferences, and request account deletion by contacting our support team.',
      'You can disable push notifications at any time through your browser or device settings.',
    ],
  },
  {
    title: 'Contact us',
    content: [
      'If you have questions about this privacy policy or how your data is handled, reach out to us at hello@orderslice.pk.',
    ],
  },
];

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-background flex flex-col">
      <CustomerNavbar />
      <main className="flex-1 pb-24 md:pb-0">
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <div className="mb-8 flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-50">
          <Shield className="h-5 w-5 text-orange-500" />
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-neutral-500">Privacy Policy</p>
          <h1 className="text-xl font-bold text-neutral-900">How we handle your data</h1>
        </div>
      </div>

      <p className="mb-2 text-sm text-neutral-500">Last updated: March 24, 2026</p>
      <p className="mb-8 text-sm leading-relaxed text-neutral-600">
        This policy explains what information OrderSlice collects, how we use it, and the choices available to you.
      </p>

      <div className="space-y-6">
        {sections.map((section) => (
          <div key={section.title} className="rounded-2xl border border-neutral-100 bg-white p-5 shadow-sm">
            <h2 className="mb-3 text-base font-bold text-neutral-900">{section.title}</h2>
            {section.content?.map((paragraph) => (
              <p key={paragraph} className="mb-2 text-sm leading-relaxed text-neutral-600 last:mb-0">{paragraph}</p>
            ))}
            {section.bullets && (
              <ul className="space-y-1.5">
                {section.bullets.map((bullet) => (
                  <li key={bullet} className="flex items-start gap-2 text-sm text-neutral-600">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-orange-400" />
                    {bullet}
                  </li>
                ))}
              </ul>
            )}
          </div>
        ))}
      </div>

      <div className="mt-8 rounded-2xl border border-orange-100 bg-orange-50 p-5">
        <h3 className="mb-1 text-sm font-bold text-neutral-900">Questions about privacy?</h3>
        <p className="mb-3 text-sm text-neutral-600">
          If you need clarification on what we store or how to request data changes, our team is here to help.
        </p>
        <a
          href="mailto:hello@orderslice.pk"
          className="inline-flex items-center gap-1.5 rounded-xl bg-orange-500 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-orange-600"
        >
          Contact support
        </a>
      </div>
      </div>
      </main>
      <CustomerFooter />
      <MobileBottomNav />
    </div>
  );
}
