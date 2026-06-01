import { Metadata } from 'next';
import PricingPageClient from './PricingPageClient';

export const metadata: Metadata = {
  title: 'Pricing - OrderSlice',
  description: 'Simple, transparent pricing for pizza shops in Pakistan. Choose the plan that fits your shop.',
};

export default function PricingPage() {
  return <PricingPageClient />;
}
