import type { Metadata } from 'next';
import { FileText } from 'lucide-react';
import CustomerNavbar from '@/src/layouts/CustomerNavbar';
import CustomerFooter from '@/src/layouts/CustomerFooter';
import MobileBottomNav from '@/src/layouts/MobileBottomNav';

export const metadata: Metadata = {
  title: 'Terms of Service | OrderSlice',
  description: 'Read the terms governing your use of the OrderSlice platform.',
};

const sections = [
  {
    title: 'Using the platform',
    content: [
      'By using OrderSlice, you agree to provide accurate information, keep your account secure, and use the platform only for lawful purposes. You are responsible for any activity that occurs under your account.',
      'We may update these terms from time to time. Continued use of the platform after changes take effect means you accept the updated terms.',
    ],
  },
  {
    title: 'Orders and payments',
    bullets: [
      'Orders are placed directly with the shop you choose. OrderSlice facilitates the connection but is not the merchant of record.',
      'Prices, availability, and promotions are set by the shop and may change without notice.',
      'Payment is processed through secure third-party payment providers. OrderSlice does not store full payment card details.',
    ],
  },
  {
    title: 'Acceptable use',
    bullets: [
      'Do not use the platform to place fraudulent or misleading orders.',
      'Do not attempt to disrupt the service, bypass access controls, or misuse another user account.',
      'Do not upload content that infringes intellectual property rights or violates applicable law.',
    ],
  },
  {
    title: 'Limitation of liability',
    content: [
      'OrderSlice provides the platform as a marketplace connecting customers with local shops. We are not responsible for the quality, safety, or accuracy of the products sold by shops.',
      'We work to keep the platform available and reliable, but no online service is entirely uninterrupted. We may perform maintenance or suspend access when necessary.',
    ],
  },
  {
    title: 'Contact',
    content: [
      'For questions about these terms, reach out to us at hello@orderslice.pk.',
    ],
  },
];

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-background flex flex-col">
      <CustomerNavbar />
      <main className="flex-1 pb-24 md:pb-0">
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <div className="mb-8 flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-50">
          <FileText className="h-5 w-5 text-orange-500" />
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-neutral-500">Terms of Service</p>
          <h1 className="text-xl font-bold text-neutral-900">Rules for using OrderSlice</h1>
        </div>
      </div>

      <p className="mb-2 text-sm text-neutral-500">Last updated: March 24, 2026</p>
      <p className="mb-8 text-sm leading-relaxed text-neutral-600">
        These terms define the responsibilities and expectations for customers using OrderSlice.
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
        <h3 className="mb-1 text-sm font-bold text-neutral-900">Have questions?</h3>
        <p className="mb-3 text-sm text-neutral-600">
          If you need clarification on these terms, reach out to our support team.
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
