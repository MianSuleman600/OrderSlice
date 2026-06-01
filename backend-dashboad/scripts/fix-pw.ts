import "dotenv/config";
import { createClient } from "@supabase/supabase-js";

const sa = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  { auth: { autoRefreshToken: false, persistSession: false } },
);

(async () => {
  try {
    const { data, error } = await sa.auth.admin.listUsers();
    if (error) { console.log("LIST_ERR", error.message); process.exit(1); return; }
    const u = data?.users?.find((x) => x.email === "miansuleman600@gmail.com");
    if (!u) { console.log("NOT_FOUND"); process.exit(1); return; }
    console.log("FOUND", u.id);

    const r = await sa.auth.admin.updateUserById(u.id, { password: "Admin@600" });
    console.log(r.error ? "UPD_ERR " + r.error.message : "UPD_OK");

    // Test login
    const s = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
    const login = await s.auth.signInWithPassword({ email: "miansuleman600@gmail.com", password: "Admin@600" });
    console.log(login.error ? "LOGIN_ERR " + login.error.message : "LOGIN_OK");
  } catch (e: any) {
    console.log("EXCEPTION", e?.message ?? e);
  }
  process.exit(0);
})();
