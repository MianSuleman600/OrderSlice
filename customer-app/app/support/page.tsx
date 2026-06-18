import type { Metadata } from 'next';
import { LifeBuoy, Mail, MessageCircle, Clock } from 'lucide-react';
import CustomerNavbar from '@/src/layouts/CustomerNavbar';
import CustomerFooter from '@/src/layouts/CustomerFooter';
import MobileBottomNav from '@/src/layouts/MobileBottomNav';

export const metadata: Metadata = {
  title: 'Help & Support | OrderSlice',
  description: 'Get help with orders, account issues, and using the OrderSlice platform.',
};

const faqs = [
  {
    q: 'How do I place an order?',
    a: 'Browse shops near you, select items from their menu, add them to your cart, and proceed to checkout. You can pay online or with cash on delivery where available.',
  },
  {
    q: 'How do I track my order?',
    a: 'Once your order is placed, you will receive real-time updates via push notifications. You can also view your order status from the Orders tab in your profile.',
  },
  {
    q: 'Can I cancel an order?',
    a: 'Cancellation depends on the shop\'s policy and how far along your order is. Contact the shop directly or reach out to us for assistance.',
  },
  {
    q: 'How do I enable or disable notifications?',
    a: 'You can manage notification permissions in your browser or device settings. On supported browsers, you\'ll be prompted to enable notifications after signing in.',
  },
  {
    q: 'How do I update my profile or address?',
    a: 'Go to your Profile page to edit your name, phone number, and saved addresses.',
  },
];

export default function SupportPage() {
  return (
    <div className="min-h-screen bg-background flex flex-col">
      <CustomerNavbar />
      <main className="flex-1 pb-24 md:pb-0">
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <div className="mb-8 flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-50">
          <LifeBuoy className="h-5 w-5 text-orange-500" />
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-neutral-500">Help & Support</p>
          <h1 className="text-xl font-bold text-neutral-900">How can we help you?</h1>
        </div>
      </div>

      {/* Contact cards */}
      <div className="mb-8 grid gap-3 sm:grid-cols-2">
        <a
          href="mailto:hello@orderslice.pk"
          className="flex items-center gap-4 rounded-2xl border border-neutral-100 bg-white p-4 shadow-sm transition hover:border-orange-200 hover:shadow-md"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-orange-50">
            <Mail className="h-5 w-5 text-orange-500" />
          </div>
          <div>
            <p className="text-sm font-semibold text-neutral-900">Email us</p>
            <p className="text-xs text-neutral-500">hello@orderslice.pk</p>
          </div>
        </a>
        <div className="flex items-center gap-4 rounded-2xl border border-neutral-100 bg-white p-4 shadow-sm">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-orange-50">
            <Clock className="h-5 w-5 text-orange-500" />
          </div>
          <div>
            <p className="text-sm font-semibold text-neutral-900">Response time</p>
            <p className="text-xs text-neutral-500">Usually within 24 hours</p>
          </div>
        </div>
      </div>

      {/* FAQ */}
      <h2 className="mb-4 text-base font-bold text-neutral-900">Frequently asked questions</h2>
      <div className="space-y-3">
        {faqs.map((faq) => (
          <details key={faq.q} className="group rounded-2xl border border-neutral-100 bg-white shadow-sm">
            <summary className="flex cursor-pointer items-center justify-between p-4 text-sm font-semibold text-neutral-900 [&::-webkit-details-marker]:hidden">
              {faq.q}
              <span className="ml-2 shrink-0 text-neutral-400 transition group-open:rotate-180">
                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                </svg>
              </span>
            </summary>
            <div className="border-t border-neutral-100 px-4 pb-4 pt-3">
              <p className="text-sm leading-relaxed text-neutral-600">{faq.a}</p>
            </div>
          </details>
        ))}
      </div>
      </div>
      </main>
      <CustomerFooter />
      <MobileBottomNav />
    </div>
  );
}
