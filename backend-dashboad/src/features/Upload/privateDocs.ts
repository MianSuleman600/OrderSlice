import { supabaseAdmin } from "../../config/supabaseClient.js";
import { AppError } from "../../utils/AppError.js";
// Call only after the caller authorizes access to this document key.
export async function getSignedDocUrl(key: string): Promise<string> {
  if (!key || key.split("/").some(part => !part || part === "." || part === ".." || /[\\\u0000-\u001f]/.test(part))) throw new AppError("Invalid document key", 400);
  const { data, error } = await supabaseAdmin.storage.from("private-docs").createSignedUrl(key, 300);
  if (error || !data?.signedUrl) throw new AppError("Could not open document", 502);
  return data.signedUrl;
}
