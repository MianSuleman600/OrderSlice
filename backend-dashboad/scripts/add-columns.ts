import "dotenv/config";
import pg from "pg";

async function main() {
  const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL! });
  try {
    // Add planId to Lead if missing
    await pool.query(
      `ALTER TABLE "Lead" ADD COLUMN IF NOT EXISTS "planId" TEXT;`
    );
    console.log("Added planId to Lead");

    // Add override fields to Subscription if missing  
    const subCols = [
      "maxBanners", "maxMenuItems", "maxCategories", 
      "maxInventoryItems", "maxOrdersPerDay", "maxTeamMembers",
      "featurePushNotifications", "featureOnlinePayments",
      "featureAdvancedReports", "featureLoyaltyProgram"
    ];
    for (const col of subCols) {
      const type = col.startsWith("feature") ? "BOOLEAN" : "INTEGER";
      await pool.query(
        `ALTER TABLE "Subscription" ADD COLUMN IF NOT EXISTS "${col}" ${type};`
      );
      console.log(`Added ${col} to Subscription`);
    }

    console.log("\nAll missing columns added!");
  } catch (err: any) {
    console.error("Error:", err.message);
  } finally {
    await pool.end();
  }
}

main();
