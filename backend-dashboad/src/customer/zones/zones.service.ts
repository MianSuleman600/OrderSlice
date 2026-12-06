import { prisma } from "../../config/prisma.js";
import { buildZoneTree } from "./deliveryZones.js";

export async function listActiveZones() {
  const zones = await prisma.deliveryZone.findMany({
    where: { isActive: true },
    select: { id: true, name: true, nameUr: true, slug: true, level: true, parentId: true, centerLat: true, centerLng: true },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }, { id: "asc" }],
  });
  return buildZoneTree(zones);
}
