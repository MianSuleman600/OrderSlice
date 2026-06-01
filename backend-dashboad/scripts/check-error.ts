import "dotenv/config";
import { createClient } from "@supabase/supabase-js";

const sa = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  { auth: { autoRefreshToken: false, persistSession: false } },
);

(async () => {
  const r = await sa.auth.admin.createUser({
    email: "miansuleman606@gmail.com",
    password: "Aa@1234567",
    email_confirm: true,
    user_metadata: { role: "owner", fullName: "Test" },
  });
  if (r.error) {
    console.log("FULL ERROR OBJECT:");
    console.log(JSON.stringify(r.error, Object.getOwnPropertyNames(r.error), 2));
    console.log("MESSAGE:", r.error.message);
    console.log("CODE:", (r.error as any).code);
    console.log("STATUS:", (r.error as any).status);
    console.log("NAME:", r.error.name);
  }
  process.exit(0);
})();
