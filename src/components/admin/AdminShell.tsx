import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { LogOut } from "lucide-react";
import { adminSupabase } from "@/lib/admin-client";
import logo from "@/assets/logo.png";

const fieldClass =
  "mt-1.5 w-full rounded-md border border-border bg-white px-3 py-2.5 text-sm focus:outline-none focus:border-primary";

export function AdminShell({ children }: { children: ReactNode }) {
  const [state, setState] = useState<"loading" | "out" | "in">("loading");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    adminSupabase.auth.getSession().then(({ data }) => setState(data.session ? "in" : "out"));
    const { data } = adminSupabase.auth.onAuthStateChange((_event, session) => setState(session ? "in" : "out"));
    return () => data.subscription.unsubscribe();
  }, []);

  async function signIn(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setBusy(true);
    const { error: signInError } = await adminSupabase.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (signInError) setError("That email and password do not match. Please try again.");
  }

  if (state === "loading") {
    return <div className="flex min-h-screen items-center justify-center text-muted-foreground">Loading...</div>;
  }

  if (state === "out") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--surface)] p-4">
        <form
          onSubmit={signIn}
          className="w-full max-w-sm rounded-2xl border border-border bg-white p-8 shadow-[var(--shadow-card)]"
        >
          <img src={logo} alt="Adedara Ola & Co." className="h-10 w-auto" />
          <h1 className="mt-6 font-display text-2xl font-bold text-navy">Staff sign in</h1>
          <label htmlFor="admin-email" className="mt-5 block text-sm font-semibold text-navy">Email</label>
          <input
            id="admin-email"
            type="email"
            autoComplete="username"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={fieldClass}
          />
          <label htmlFor="admin-password" className="mt-4 block text-sm font-semibold text-navy">Password</label>
          <input
            id="admin-password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={fieldClass}
          />
          {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
          <button
            disabled={busy}
            className="mt-6 w-full rounded-md bg-primary px-4 py-3 font-semibold text-primary-foreground transition-colors hover:bg-navy disabled:opacity-60"
          >
            {busy ? "Signing in..." : "Sign in"}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--surface)]">
      <header className="border-b border-border bg-white">
        <div className="container-x flex items-center justify-between py-3">
          <a href="/admin" className="flex items-center gap-3">
            <img src={logo} alt="Adedara Ola & Co." className="h-9 w-auto" />
            <span className="font-display font-semibold text-navy">Insights editor</span>
          </a>
          <div className="flex items-center gap-5 text-sm">
            <a href="/insights" className="text-secondary hover:text-navy">View site</a>
            <button
              type="button"
              onClick={() => adminSupabase.auth.signOut()}
              className="inline-flex items-center gap-1.5 font-semibold text-primary hover:text-navy"
            >
              <LogOut className="h-4 w-4" /> Sign out
            </button>
          </div>
        </div>
      </header>
      <main className="container-x py-8">{children}</main>
    </div>
  );
}