import { PrismaClient } from "../generated/prisma/client.js";
import { encrypt } from "../src/features/payments/encryption.service.js";
import { PrismaPg } from "@prisma/adapter-pg";
import pg from "pg";
import dotenv from "dotenv";
import path from "node:path";
import fs from "node:fs";

// Load backend .env
const envPath = path.resolve(process.cwd(), ".env");
if (fs.existsSync(envPath)) {
  dotenv.config({ path: envPath });
  console.log("Loaded backend .env variables from:", envPath);
} else {
  console.error("Could not find backend .env file at:", envPath);
  process.exit(1);
}

const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL!,
});
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

async function main() {
  console.log("Fetching shops in the database...");
  const shops = await prisma.shop.findMany({
    include: {
      profile: true,
      paymentGatewayConfigs: true,
    },
  });

  if (shops.length === 0) {
    console.error("No shops found in the database! Run prisma seed first.");
    return;
  }

  console.log(`Found ${shops.length} shop(s):`);
  for (const s of shops) {
    console.log(`- Shop ID: ${s.id}, Name: ${s.profile?.shopName || "Unnamed"}, Status: ${s.status}`);
  }

  // We will configure JazzCash for all existing shops or the first one. Let's do it for all active ones.
  const targetShops = shops;
  const merchantId = "MC778736";
  const secretKey = "whyyw01u32";
  const integritySalt = "3w3ew23x12";

  console.log("\nConfiguring JazzCash credentials:");
  console.log(`- Merchant ID: ${merchantId}`);
  console.log(`- Secret Key / Password: ${secretKey}`);
  console.log(`- Integrity Salt (API Key): ${integritySalt}`);

  const encryptedMerchantId = encrypt(merchantId);
  const encryptedSecretKey = encrypt(secretKey);
  const encryptedApiKey = encrypt(integritySalt);

  for (const shop of targetShops) {
    const shopName = shop.profile?.shopName || "Unnamed";
    console.log(`\nUpdating PaymentGatewayConfig for Shop: ${shopName} (${shop.id})...`);

    // 1. Upsert payment gateway config
    const upserted = await prisma.paymentGatewayConfig.upsert({
      where: {
        shopId_provider: {
          shopId: shop.id,
          provider: "jazzcash",
        },
      },
      update: {
        encryptedMerchantId,
        encryptedSecretKey,
        encryptedApiKey,
        isActive: true,
        isTestMode: true,
      },
      create: {
        shopId: shop.id,
        provider: "jazzcash",
        encryptedMerchantId,
        encryptedSecretKey,
        encryptedApiKey,
        isActive: true,
        isTestMode: true,
      },
    });

    console.log(`✅ Configured JazzCash! ID: ${upserted.id}`);

    // 2. Enable JazzCash in shop settings
    console.log(`Enabling "jazzcash" payment method in settings for Shop: ${shopName}...`);
    const settings = await prisma.shopSettings.upsert({
      where: { shopId: shop.id },
      update: {
        enabledPaymentMethods: ["cash", "jazzcash", "easypaisa", "card", "online"]
      },
      create: {
        shopId: shop.id,
        enabledPaymentMethods: ["cash", "jazzcash", "easypaisa", "card", "online"]
      }
    });

    console.log(`✅ Enabled payment methods: ${JSON.stringify(settings.enabledPaymentMethods)}`);
  }
}

main()
  .catch((err) => {
    console.error("Error configuring JazzCash:", err);
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });
