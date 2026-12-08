import { useEffect, useState } from "react";
import { useRouterState } from "@tanstack/react-router";
import {
  analyticsAvailable,
  getChoice,
  loadAnalytics,
  setChoice,
  trackPageView,
  type Choice,
} from "@/lib/analytics";

// Pages that are never counted.
const SKIP = ["/admin", "/associates/stage-2"];

export function CookieBanner() {
  const [choice, setChoiceState] = useState<Choice>(null);
  const [ready, setReady] = useState(false);
  const { location } = useRouterState();

  useEffect(() => {
    const sync = () => setChoiceState(getChoice());
    sync();
    setReady(true);
    if (getChoice() === "granted") loadAnalytics();
    window.addEventListener("cookie-choice", sync);
    return () => window.removeEventListener("cookie-choice", sync);
  }, []);

  // Count each page view, but only after the visitor has accepted.
  useEffect(() => {
    if (choice !== "granted") return;
    if (SKIP.some((path) => location.pathname.startsWith(path))) return;
    trackPageView(location.pathname);
  }, [choice, location.pathname]);

  if (!analyticsAvailable || !ready || choice !== null) return null;

  return (
    <div
      role="dialog"
      aria-label="Cookie choices"
      className="fixed inset-x-4 bottom-4 z-[70] rounded-2xl border border-border bg-white p-5 shadow-[var(--shadow-card)] md:right-auto md:max-w-md"
    >
      <p className="font-display font-semibold text-navy">Can we use analytics cookies?</p>
      <p className="mt-2 text-sm leading-relaxed text-secondary">
        We use cookies to understand how people use this site, so we can improve it and give you a better experience. The
        site works fine without them, they only start if you accept, and you can change your mind at any time. Read our{" "}
        <a href="/privacy#section-10" className="font-semibold text-primary underline">
          Privacy Policy
        </a>
        .
      </p>
      <div className="mt-4 flex gap-3">
        <button
          type="button"
          onClick={() => setChoice("granted")}
          className="rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-colors hover:bg-navy"
        >
          Accept
        </button>
        <button
          type="button"
          onClick={() => setChoice("denied")}
          className="rounded-md border border-border px-4 py-2 text-sm font-semibold text-navy transition-colors hover:bg-muted"
        >
          Decline
        </button>
      </div>
    </div>
  );
}