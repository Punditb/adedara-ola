import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

// Used only on the staff pages: it can sign people in and remembers them in this browser.
export const adminSupabase = createClient(url || "http://localhost", anonKey || "missing-key", {
  auth: { persistSession: true, autoRefreshToken: true, storageKey: "adedara-admin-auth" },
});

// Calls our own secure server code with the signed-in person's pass attached.
export async function adminFetch(path: string, init: RequestInit = {}) {
  const { data } = await adminSupabase.auth.getSession();
  const token = data.session?.access_token;
  const headers = new Headers(init.headers);
  if (token) headers.set("Authorization", `Bearer ${token}`);
  return fetch(path, { ...init, headers });
}