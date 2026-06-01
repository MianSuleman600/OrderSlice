import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();
async function main() {
  const subs = await prisma.subscription.findMany({
    include: { shop: { select: { name: true } } }
  });
  for (const s of subs) {
    console.log({
      shop: s.shop?.name,
      plan: s.planTier,
      status: s.status,
      features: {
        pushNotifications: s.featurePushNotifications,
        onlinePayments: s.featureOnlinePayments,
        advancedReports: s.featureAdvancedReports,
        loyaltyProgram: s.featureLoyaltyProgram,
      }
    });
  }
}
main().catch(console.error).finally(() => prisma.$disconnect());
