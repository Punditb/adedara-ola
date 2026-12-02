import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

// Public, read-only client. Row-level security lets it see published articles only.
export const supabase = createClient(url || "http://localhost", anonKey || "missing-key", {
  auth: { persistSession: false },
});