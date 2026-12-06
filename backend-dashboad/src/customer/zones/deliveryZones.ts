import { z } from "zod";

export const deliveryZoneIdSchema = z.union([z.string().uuid(), z.string().max(100).regex(/^dz-[a-z0-9]+(?:-[a-z0-9]+)*$/)]);

export interface ZoneNode {
  id: string;
  parentId: string | null;
}

export type ZoneTree<T extends ZoneNode> = T & { children: ZoneTree<T>[] };

export function buildZoneTree<T extends ZoneNode>(zones: T[]): ZoneTree<T>[] {
  function branch(parentId: string | null): ZoneTree<T>[] {
    return zones.filter(zone => zone.parentId === parentId)
      .map(zone => ({ ...zone, children: branch(zone.id) }));
  }
  return branch(null);
}

export function zoneDescendants(tree: ZoneTree<ZoneNode>[], zoneId: string): string[] {
  for (const zone of tree) {
    if (zone.id === zoneId) return [zone.id, ...zone.children.flatMap(collect)];
    const descendants = zoneDescendants(zone.children, zoneId);
    if (descendants.length) return descendants;
  }
  return [];
}

function collect(zone: ZoneTree<ZoneNode>): string[] {
  return [zone.id, ...zone.children.flatMap(collect)];
}
