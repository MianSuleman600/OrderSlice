import { notFound } from 'next/navigation';
import { OrderClientPage } from '@/src/features/orders/components/OrderClientPage';

interface PageProps {
  params: Promise<{ orderId: string }>;
}

export async function generateMetadata({ params }: PageProps) {
  const { orderId } = await params;
  return { title: `Order #${orderId.slice(-6)} | Dashboard` };
}

export default async function OrderDetailPage({ params }: PageProps) {
  const { orderId } = await params;

  if (!orderId) {
    notFound();
  }

  return <OrderClientPage orderId={orderId} />;
}
