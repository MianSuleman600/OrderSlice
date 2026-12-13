'use client';

import { useQuery } from '@tanstack/react-query';
import { apiGet, extractApiError } from '@/lib/api';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Button } from '@/components/ui/button';

interface ShopFilterProps {
  value: string;
  onChange: (shopId: string) => void;
  includeAll?: boolean;
}

export default function ShopFilter({ value, onChange, includeAll = true }: ShopFilterProps) {
  const query = useQuery({
    queryKey: ['finance-shop-options'],
    queryFn: () => apiGet<Array<{ id: string; name: string }>>('/finance/shops'),
    staleTime: 60_000,
  });
  if (query.isError) return (
    <div className="flex items-center gap-2">
      <p role="alert" className="text-sm text-destructive">{extractApiError(query.error)}</p>
      <Button size="sm" variant="outline" onClick={() => void query.refetch()}>Retry shop filter</Button>
    </div>
  );

  return (
    <Select value={value} onValueChange={onChange} disabled={query.isPending}>
      <SelectTrigger className="w-64" aria-label="Filter by shop">
        <SelectValue placeholder={query.isPending ? 'Loading shops...' : 'Select a shop'} />
      </SelectTrigger>
      <SelectContent>
        {includeAll && <SelectItem value="all">All Shops</SelectItem>}
        {query.data?.map((shop) => (
          <SelectItem key={shop.id} value={shop.id}>
            {shop.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
