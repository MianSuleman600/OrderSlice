import type { Metadata } from 'next';
import ShopInteriorPage from '@/src/features/shop-detail/components/ShopInteriorPage';

interface ShopPageProps {
  params: Promise<{ slug: string }>;
}

async function getShopName(slug: string): Promise<string | null> {
  try {
    const baseUrl = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';
    const res = await fetch(`${baseUrl}/api/v1/customer/shops/${slug}`, {
      next: { revalidate: 60 },
    });
    const json = await res.json();
    return json?.data?.shop?.shopName ?? null;
  } catch {
    return null;
  }
}

export async function generateMetadata({ params }: ShopPageProps): Promise<Metadata> {
  const { slug } = await params;
  const shopName = await getShopName(slug);
  const title = shopName ? `${shopName} - OrderSlice` : 'OrderSlice';

  return {
    title,
    description: shopName
      ? `Browse the menu and order from ${shopName} on OrderSlice`
      : 'OrderSlice - Order food online',
    openGraph: {
      title,
      description: shopName ? `Order delicious food from ${shopName}` : undefined,
      type: 'website',
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description: shopName ? `Order delicious food from ${shopName}` : undefined,
    },
  };
}

export default async function ShopPage({ params }: ShopPageProps) {
  const { slug } = await params;
  return <ShopInteriorPage slug={slug} />;
}
