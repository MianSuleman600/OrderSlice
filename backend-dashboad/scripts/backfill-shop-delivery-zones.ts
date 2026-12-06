import { prisma } from "../src/config/prisma.js";
import { listActiveZones } from "../src/customer/zones/zones.service.js";

const apply = process.argv.includes("--apply");
const normalize = (name: string) => name.trim().toLowerCase();

try {
  const roots = await listActiveZones();
  if (!roots.length) throw new Error("Seed delivery zones before running the backfill.");
  const zones = roots.flatMap(root => [root, ...root.children.flatMap(town => [town, ...town.children])]);
  const shops = await prisma.shopProfile.findMany({ where: { zoneId: null }, select: { id: true, city: true } });
  for (const shop of shops) {
    const matches = zones.filter(zone => shop.city && normalize(zone.name) === normalize(shop.city));
    if (matches.length !== 1) {
      console.info(`Unmatched shop profile ${shop.id}: ${JSON.stringify(shop.city)}`);
      continue;
    }
    const zone = matches[0]!;
    if (apply) await prisma.shopProfile.updateMany({
      where: { id: shop.id, zoneId: null, city: shop.city }, data: { zoneId: zone.id },
    });
    console.info(`${apply ? "Matched" : "Would match"} ${shop.id} -> ${zone.slug}`);
  }
} finally {
  await prisma.$disconnect();
}
