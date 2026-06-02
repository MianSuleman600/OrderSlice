'use client';

import { useShops } from '@/hooks/useShops';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

interface ShopFilterProps {
  value: string;
  onChange: (shopId: string) => void;
  includeAll?: boolean;
}

export default function ShopFilter({ value, onChange, includeAll = true }: ShopFilterProps) {
  const { data, isLoading } = useShops({ limit: 200 });
  const shops = data?.shops ?? [];

  return (
    <Select value={value} onValueChange={onChange} disabled={isLoading}>
      <SelectTrigger className="w-64">
        <SelectValue placeholder={isLoading ? 'Loading shops...' : 'Select a shop'} />
      </SelectTrigger>
      <SelectContent>
        {includeAll && <SelectItem value="all">All Shops</SelectItem>}
        {shops.map((shop) => (
          <SelectItem key={shop.id} value={shop.id}>
            {shop.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
