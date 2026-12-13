// scripts/create-admin.ts
//
// Provisions or rotates credentials for an explicitly scoped admin account.
//
//   npx tsx scripts/create-admin.ts
//   npx tsx scripts/create-admin.ts --reset-mfa
//
// There is deliberately NO default password. Credentials come from
// ADMIN_EMAIL / ADMIN_PASSWORD or an interactive prompt. The password must pass
// the same policy as the API (`strongPassword` in src/core/auth/auth.schema.ts).
//
// Optional: ADMIN_NAME (defaults to "Admin").

import "dotenv/config";
import { createInterface } from "node:readline/promises";
import { PrismaClient } from "../generated/prisma/client.js";
import { createClient } from "@supabase/supabase-js";
import { PrismaPg } from "@prisma/adapter-pg";
import { z } from "zod";
import pg from "pg";
import { strongPassword } from "../src/core/auth/auth.schema.js";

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

const emailSchema = z
  .string()
  .trim()
  .email("Enter a valid email address")
  .max(254, "Email address is too long")
  .transform((value) => value.toLowerCase());

// ── Prompt helpers ────────────────────────────────────────────────────────────

async function prompt(question: string): Promise<string> {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  try {
    return await rl.question(question);
  } finally {
    rl.close();
  }
}

/** Read a password without echoing it. Falls back to a normal prompt when stdin is not a TTY. */
async function promptHidden(question: string): Promise<string> {
  const stdin = process.stdin;
  const stdout = process.stdout;

  if (!stdin.isTTY || typeof stdin.setRawMode !== "function") {
    return prompt(question);
  }

  return new Promise((resolve, reject) => {
    let value = "";

    const cleanup = () => {
      stdin.removeListener("data", onData);
      stdin.setRawMode(false);
      stdin.pause();
    };

    const onData = (chunk: string) => {
      for (const char of chunk) {
        if (char === "\r" || char === "\n" || char === "\u0004") {
          cleanup();
          stdout.write("\n");
          resolve(value);
          return;
        }
        if (char === "\u0003") {
          cleanup();
          stdout.write("\n");
          reject(new Error("Cancelled"));
          return;
        }
        if (char === "\u007f" || char === "\b") {
          if (value.length > 0) {
            value = value.slice(0, -1);
            stdout.write("\b \b");
          }
          continue;
        }
        value += char;
        stdout.write("*");
      }
    };

    stdout.write(question);
    stdin.setEncoding("utf8");
    stdin.setRawMode(true);
    stdin.resume();
    stdin.on("data", onData);
  });
}

// ── Validation ────────────────────────────────────────────────────────────────

function validateEmail(value: string): string {
  const parsed = emailSchema.safeParse(value);
  if (!parsed.success) {
    throw new Error(`Invalid email:\n${parsed.error.issues.map((issue) => `  • ${issue.message}`).join("\n")}`);
  }
  return parsed.data;
}

function validatePassword(value: string): string {
  const parsed = strongPassword.safeParse(value);
  if (!parsed.success) {
    throw new Error(
      `Password does not meet the policy:\n${parsed.error.issues
        .map((issue) => `  • ${issue.message}`)
        .join("\n")}`,
    );
  }
  return parsed.data;
}

async function askValidated<T>(
  read: () => Promise<string>,
  validate: (value: string) => T,
): Promise<T> {
  for (;;) {
    try {
      return validate((await read()).trim());
    } catch (error) {
      console.error(`\n${error instanceof Error ? error.message : String(error)}\n`);
      if (!process.stdin.isTTY) throw error;
    }
  }
}

// ── Supabase helpers ──────────────────────────────────────────────────────────

async function findAuthUserByEmail(email: string) {
  const perPage = 1000;
  for (let page = 1; ; page++) {
    const { data, error } = await supabaseAdmin.auth.admin.listUsers({ page, perPage });
    if (error) throw error;

    const match = data.users.find((user) => user.email?.toLowerCase() === email);
    if (match) return match;
    if (data.users.length < perPage) return null;
  }
}

const adminAccessSchema = z.enum(["platform", "operations", "finance", "support"]);
type AdminAccess = z.infer<typeof adminAccessSchema>;

function validateAccess(value: string): AdminAccess {
  const access = adminAccessSchema.safeParse(value.trim());
  if (!access.success) throw new Error("Choose platform, operations, finance, or support.");
  return access.data;
}

async function main() {
  const email = process.env.ADMIN_EMAIL?.trim()
    ? validateEmail(process.env.ADMIN_EMAIL.trim())
    : await askValidated(() => prompt("Admin email: "), validateEmail);
  const fullName = process.env.ADMIN_NAME?.trim() || "Admin";
  const access = process.env.ADMIN_ACCESS
    ? validateAccess(process.env.ADMIN_ACCESS)
    : await askValidated(() => prompt("Admin access (platform/operations/finance/support): "), validateAccess);

  const existing = await prisma.user.findUnique({
    where: { email },
    select: { id: true, role: true, identities: { where: { provider: "supabase" } } },
  });
  if (existing && existing.role !== "admin") {
    throw new Error("This email belongs to a non-admin account. Use a dedicated staff email.");
  }
  const providerUser = await findAuthUserByEmail(email);
  if (providerUser && (!existing || (existing.id !== providerUser.id
    && !existing.identities.some(identity => identity.providerUserId === providerUser.id)))) {
    throw new Error("This identity is already in use without a matching admin record. Use a dedicated staff email.");
  }
  if (!providerUser && existing) {
    throw new Error("This admin record has no matching Supabase account. Verify the target project and identity before provisioning.");
  }

  const resetMfa = process.argv.includes("--reset-mfa");
  if (resetMfa && (!providerUser || !existing)) throw new Error("MFA recovery requires a pre-existing admin account.");

  const password = process.env.ADMIN_PASSWORD
    ? validatePassword(process.env.ADMIN_PASSWORD)
    : await askValidated(() => promptHidden("New unique admin password: "), validatePassword);
  if (password.length < 14) throw new Error("Use at least 14 characters for an admin password.");

  if (resetMfa && existing) {
    // If provider recovery fails partway, keep this account disabled until an operator retries.
    await prisma.$transaction([
      prisma.user.update({ where: { id: existing.id, role: "admin" }, data: { adminAccess: null, passwordUpdatedAt: new Date() } }),
      prisma.adminSession.deleteMany({ where: { userId: existing.id } }),
    ]);
  }

  let providerId: string;
  if (providerUser) {
    const { error } = await supabaseAdmin.auth.admin.updateUserById(providerUser.id, { password });
    if (error) throw error;
    providerId = providerUser.id;
  } else {
    const { data, error } = await supabaseAdmin.auth.admin.createUser({
      email, password, email_confirm: true, user_metadata: { fullName },
    });
    if (error || !data.user) throw error ?? new Error("Supabase returned no user");
    providerId = data.user.id;
  }

  try {
    if (resetMfa) {
      const { data, error } = await supabaseAdmin.auth.admin.mfa.listFactors({ userId: providerId });
      if (error) throw error;
      for (const factor of data.factors) {
        const { error: deletionError } = await supabaseAdmin.auth.admin.mfa.deleteFactor({ userId: providerId, id: factor.id });
        if (deletionError) throw deletionError;
      }
    }

    await prisma.$transaction(async tx => {
      const now = new Date();
      const user = existing
        ? await tx.user.update({ where: { id: existing.id, role: "admin" }, data: { adminAccess: access, passwordUpdatedAt: now } })
        : await tx.user.create({ data: { id: providerId, email, role: "admin", adminAccess: access, passwordUpdatedAt: now } });
      await tx.profile.upsert({
        where: { userId: user.id }, update: {}, create: { userId: user.id, fullName },
      });
      const identity = await tx.userIdentity.upsert({
        where: { provider_providerUserId: { provider: "supabase", providerUserId: providerId } },
        update: {}, create: { provider: "supabase", providerUserId: providerId, userId: user.id, email },
      });
      if (identity.userId !== user.id) throw new Error("The Supabase identity belongs to a different account.");
      await tx.adminSession.deleteMany({ where: { userId: user.id } });
      await tx.authAuditLog.create({ data: {
        action: resetMfa ? "admin.account.mfa_reset" : "admin.account.provisioned",
        userId: user.id, metadata: { source: "operator-cli", access },
      } });
    });
  } catch (error) {
    if (!providerUser) {
      const rollback = await supabaseAdmin.auth.admin.deleteUser(providerId);
      if (rollback.error) throw new Error("Admin provisioning failed and Supabase cleanup requires operator attention.", { cause: error });
    }
    throw error;
  }

  console.log(`Admin ready for sign-in and authenticator verification: ${email} (${access})`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
