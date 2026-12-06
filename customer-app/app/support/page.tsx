import type { Metadata } from 'next';
import { LifeBuoy, Mail, Clock, ChevronDown, MessageCircle } from 'lucide-react';
import CustomerNavbar from '@/src/layouts/CustomerNavbar';
import CustomerFooter from '@/src/layouts/CustomerFooter';
import MobileBottomNav from '@/src/layouts/MobileBottomNav';
import MobilePageHeader from '@/src/components/MobilePageHeader';
import { getWhatsAppSupportUrl, SUPPORT_EMAIL } from '@/src/config/support';

export const metadata: Metadata = {
  title: 'Help & Support | OrderSlice',
  description: 'Get help with orders, account issues, and using the OrderSlice platform.',
};

const faqs = [
  {
    q: 'How do I place an order?',
    a: 'Browse shops near you, select items from their menu, add them to your cart, and proceed to checkout. You can pay online via JazzCash/EasyPaisa or with cash on delivery where available.',
  },
  {
    q: 'How do I track my order?',
    a: 'Once your order is placed, you receive real-time status updates and push notifications. You can also track live progress from the Orders tab.',
  },
  {
    q: 'Can I cancel an order?',
    a: "Cancellation depends on the shop's policy and how far along your order is. Contact the shop directly from the order page or reach out to support.",
  },
  {
    q: 'How do I enable or disable notifications?',
    a: 'Manage notification permissions in your browser or device settings, or toggle order and promo preferences inside your Profile page.',
  },
  {
    q: 'How do I update my profile or address?',
    a: 'Go to your Profile page to edit your name, phone number, avatar, and saved delivery addresses.',
  },
];

export default function SupportPage() {
  return (
    <div className="min-h-screen bg-background flex flex-col">
      <div className="hidden lg:block">
        <CustomerNavbar />
      </div>
      <MobilePageHeader title="Help & Support" backHref="/" />

      <main className="flex-1 pb-28 lg:pb-12">
        <div className="mx-auto max-w-3xl px-5 py-6 lg:py-10">
          <div className="hidden lg:flex mb-8 items-center gap-3.5">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FFEBE4] text-[#FF7622]">
              <LifeBuoy className="h-6 w-6" />
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Help &amp; Support</p>
              <h1 className="font-display text-2xl font-bold text-foreground">How can we help you?</h1>
            </div>
          </div>

          {/* Contact cards */}
          <div className="mb-8 grid gap-3.5 sm:grid-cols-3">
            <a
              href={getWhatsAppSupportUrl()}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-4 rounded-[20px] border border-border/60 bg-card p-4 shadow-soft transition hover:border-emerald-500/40"
            >
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-600">
                <MessageCircle className="h-5 w-5" />
              </div>
              <div>
                <p className="font-display text-[15px] font-bold text-foreground">WhatsApp Support</p>
                <p className="text-xs text-muted-foreground">Chat with our team</p>
              </div>
            </a>

            <a
              href={`mailto:${SUPPORT_EMAIL}`}
              className="flex items-center gap-4 rounded-[20px] border border-border/60 bg-card p-4 shadow-soft transition hover:border-primary/40"
            >
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#FFEBE4] text-[#FF7622]">
                <Mail className="h-5 w-5" />
              </div>
              <div>
                <p className="font-display text-[15px] font-bold text-foreground">Email Support</p>
                <p className="text-xs text-muted-foreground">{SUPPORT_EMAIL}</p>
              </div>
            </a>

            <div className="flex items-center gap-4 rounded-[20px] border border-border/60 bg-card p-4 shadow-soft">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#FFEBE4] text-[#FF7622]">
                <Clock className="h-5 w-5" />
              </div>
              <div>
                <p className="font-display text-[15px] font-bold text-foreground">Response Time</p>
                <p className="text-xs text-muted-foreground">Usually within 24 hours</p>
              </div>
            </div>
          </div>

          {/* FAQ */}
          <h2 className="font-display mb-4 text-[18px] font-bold text-foreground">
            Frequently Asked Questions
          </h2>
          <div className="space-y-3">
            {faqs.map((faq) => (
              <details
                key={faq.q}
                className="group rounded-[18px] border border-border/60 bg-card shadow-xs"
              >
                <summary className="flex cursor-pointer items-center justify-between p-4 font-display text-[14px] font-bold text-foreground [&::-webkit-details-marker]:hidden">
                  {faq.q}
                  <ChevronDown className="ml-2 h-4 w-4 shrink-0 text-muted-foreground transition group-open:rotate-180 group-open:text-[#FF7622]" />
                </summary>
                <div className="border-t border-border/50 px-4 pb-4 pt-3">
                  <p className="text-[13px] leading-relaxed text-muted-foreground">{faq.a}</p>
                </div>
              </details>
            ))}
          </div>
        </div>
      </main>

      <div className="hidden lg:block">
        <CustomerFooter />
      </div>
      <MobileBottomNav />
    </div>
  );
}
