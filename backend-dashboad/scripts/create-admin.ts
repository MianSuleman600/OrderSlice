// scripts/create-admin.ts
// Run: npx tsx scripts/create-admin.ts
import "dotenv/config";
import { PrismaClient } from "../generated/prisma/client.js";
import { createClient } from "@supabase/supabase-js";
import { PrismaPg } from "@prisma/adapter-pg";
import pg from "pg";

const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL!,
});
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

const SUPABASE_URL = process.env.SUPABASE_URL!;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY!;

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env");
  process.exit(1);
}

const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

async function upsertSupabaseUser(opts: {
  email: string;
  password: string;
  role: string;
  fullName: string;
}): Promise<string> {
  const { data: existing } = await supabaseAdmin.auth.admin.listUsers();
  const found = existing?.users.find((u) => u.email === opts.email);

  if (found) {
    console.log(`  [supabase] User already exists: ${opts.email} (${found.id})`);
    await supabaseAdmin.auth.admin.updateUserById(found.id, {
      user_metadata: { role: opts.role, fullName: opts.fullName },
    });
    return found.id;
  }

  const { data, error } = await supabaseAdmin.auth.admin.createUser({
    email: opts.email,
    password: opts.password,
    email_confirm: true,
    user_metadata: { role: opts.role, fullName: opts.fullName },
  });

  if (error || !data?.user) {
    throw new Error(`Supabase createUser failed: ${error?.message}`);
  }

  console.log(`  [supabase] Created user: ${opts.email} (${data.user.id})`);
  return data.user.id;
}

async function main() {
  console.log("Creating admin account...\n");

  const uid = await upsertSupabaseUser({
    email: "miansuleman600@gmail.com",
    password: "admin",
    role: "admin",
    fullName: "Admin",
  });

  await prisma.user.upsert({
    where: { id: uid },
    update: { role: "admin" },
    create: {
      id: uid,
      email: "miansuleman600@gmail.com",
      role: "admin",
      password: "supabase-managed",
      profile: { create: { fullName: "Admin" } },
    },
  });

  console.log(`  [db] Admin upserted: miansuleman600@gmail.com`);
  console.log("\nDone! You can now login at /admin/auth/login with:");
  console.log("  Email:    miansuleman600@gmail.com");
  console.log("  Password: admin");

  await prisma.$disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
