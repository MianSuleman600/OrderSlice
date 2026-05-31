import type { Metadata } from 'next';
import DashboardSupportPageContent from '@/src/features/support/components/DashboardSupportPageContent';

export const metadata: Metadata = {
  title: 'Dashboard Support | OrderSlice',
  description: 'Submit complaints, support issues, and order-linked help requests directly from the shop dashboard.',
};

type DashboardSupportPageProps = {
  searchParams: Promise<{
    orderId?: string;
    subject?: string;
  }>;
};

export default async function DashboardSupportPage({ searchParams }: DashboardSupportPageProps) {
  const params = await searchParams;

  return (
    <DashboardSupportPageContent
      initialOrderId={params.orderId ?? ''}
      initialSubject={params.subject ?? ''}
    />
  );
}