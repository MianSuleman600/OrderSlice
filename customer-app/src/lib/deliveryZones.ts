import { useQuery } from '@tanstack/react-query';
import apiClient from '@/lib/apiClient';

export type DeliveryZone = {
  id: string;
  name: string;
  nameUr: string | null;
  slug: string;
  level: 'DISTRICT' | 'TOWN' | 'AREA';
  parentId: string | null;
  centerLat: number | null;
  centerLng: number | null;
  children: DeliveryZone[];
};

export function useDeliveryZones() {
  return useQuery({
    queryKey: ['delivery-zones'],
    queryFn: async ({ signal }) => {
      const { data } = await apiClient.get<{ data: { zones: DeliveryZone[] } }>('/zones', { signal });
      return data.data.zones;
    },
    staleTime: 300_000,
  });
}

export function findZonePath(zones: DeliveryZone[], id: string): DeliveryZone[] {
  for (const zone of zones) {
    if (zone.id === id) return [zone];
    const path = findZonePath(zone.children, id);
    if (path.length) return [zone, ...path];
  }
  return [];
}

export function findZoneByExactName(zones: DeliveryZone[], name: string): DeliveryZone | null {
  const normalized = name.trim().toLowerCase();
  const matches: DeliveryZone[] = [];
  function visit(branch: DeliveryZone[]) {
    for (const zone of branch) {
      if ([zone.name, zone.nameUr].some(label => label?.trim().toLowerCase() === normalized)) matches.push(zone);
      visit(zone.children);
    }
  }
  visit(zones);
  return matches.length === 1 ? matches[0] : null;
}
