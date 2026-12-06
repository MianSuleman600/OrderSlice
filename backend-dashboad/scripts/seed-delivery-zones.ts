import { prisma } from "../src/config/prisma.js";
import { launchDeliveryZones } from "../prisma/launch-delivery-zones.js";

try {
  await prisma.$transaction(async (tx) => {
    const district = { ...launchDeliveryZones.district, level: "DISTRICT" as const, isActive: true };
    const { id } = await tx.deliveryZone.upsert({ where: { slug: district.slug }, create: district, update: district });
    for (const [sortOrder, town] of launchDeliveryZones.towns.entries()) {
      const data = { ...town, parentId: id, level: "TOWN" as const, isActive: true, sortOrder };
      await tx.deliveryZone.upsert({ where: { slug: data.slug }, create: data, update: data });
    }
  });
  console.info("Launch delivery zones seeded.");
} finally {
  await prisma.$disconnect();
}
