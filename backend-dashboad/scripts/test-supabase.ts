import "dotenv/config";
import { createClient } from "@supabase/supabase-js";

const sa = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  { auth: { autoRefreshToken: false, persistSession: false } },
);

(async () => {
  const timeout = setTimeout(() => { console.log("TIMEOUT"); process.exit(1); }, 15000);
  try {
    const r = await sa.auth.admin.createUser({
      email: "test-debug-" + Date.now() + "@temp.com",
      password: "Aa@1234567",
      email_confirm: true,
      user_metadata: { role: "owner", fullName: "Test" },
    });
    clearTimeout(timeout);
    if (r.error) console.log("ERR:", r.error.message);
    else console.log("OK");
  } catch (e: any) {
    clearTimeout(timeout);
    console.log("EXC:", e?.message ?? e);
  }
  process.exit(0);
})();
