import ShopItemDetailPage from '@/src/features/shop-detail/components/ShopItemDetailPage';

interface ShopItemPageProps {
  params: Promise<{ slug: string; itemId: string }>;
}

export default async function ShopItemPage({ params }: ShopItemPageProps) {
  const { slug, itemId } = await params;
  return <ShopItemDetailPage slug={slug} itemId={itemId} />;
}
