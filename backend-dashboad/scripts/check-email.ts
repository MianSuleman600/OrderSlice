import "dotenv/config";
import { createClient } from "@supabase/supabase-js";

const sa = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  { auth: { autoRefreshToken: false, persistSession: false } },
);

(async () => {
  const { data } = await sa.auth.admin.listUsers();
  const users = data?.users ?? [];
  const target = "miansuleman606@gmail.com";
  const found = users.find(u => u.email === target);
  if (found) {
    console.log("EXISTS:", found.id, found.email, "created:", found.created_at);
    // Try to create it to see error
    const r = await sa.auth.admin.createUser({
      email: target,
      password: "Aa@1234567",
      email_confirm: true,
      user_metadata: { role: "owner", fullName: "Test" },
    });
    if (r.error) console.log("CREATE_ERR:", JSON.stringify(r.error));
    else console.log("CREATE_OK");
  } else {
    console.log("NOT_FOUND in Supabase");
  }
  process.exit(0);
})();
