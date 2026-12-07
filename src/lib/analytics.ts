const GA_ID = import.meta.env.VITE_GA_ID as string | undefined;
const KEY = "adedara-cookie-choice";

// Analytics is only available when a real Google Analytics ID (starting with G-) has been set.
export const analyticsAvailable = Boolean(GA_ID && GA_ID.startsWith("G-"));

export type Choice = "granted" | "denied" | null;

type GtagWindow = Window & {
  dataLayer?: unknown[];
  gtag?: (...args: unknown[]) => void;
  [key: string]: unknown;
};

export function getChoice(): Choice {
  try {
    const value = window.localStorage.getItem(KEY);
    return value === "granted" || value === "denied" ? value : null;
  } catch {
    return null;
  }
}

let loaded = false;

export function loadAnalytics() {
  if (loaded || !analyticsAvailable || typeof window === "undefined") return;
  loaded = true;
  const w = window as GtagWindow;
  w[`ga-disable-${GA_ID}`] = false;
  w.dataLayer = w.dataLayer || [];
  w.gtag = function () {
    // Google's tag needs the special "arguments" object here, not a normal list.
    // eslint-disable-next-line prefer-rest-params
    (w.dataLayer as unknown[]).push(arguments);
  };
  w.gtag("js", new Date());
  w.gtag("config", GA_ID, { send_page_view: false });

  const script = document.createElement("script");
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${GA_ID}`;
  document.head.appendChild(script);
}

function stopAnalytics() {
  const w = window as GtagWindow;
  w[`ga-disable-${GA_ID}`] = true;
  for (const part of document.cookie.split(";")) {
    const name = part.split("=")[0].trim();
    if (name.startsWith("_ga")) {
      document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/`;
      document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/; domain=.${window.location.hostname}`;
    }
  }
}

export function setChoice(choice: "granted" | "denied") {
  try {
    window.localStorage.setItem(KEY, choice);
  } catch {
    // Private browsing may block storage. The choice then lasts only for this visit.
  }
  if (choice === "granted") loadAnalytics();
  else stopAnalytics();
  window.dispatchEvent(new Event("cookie-choice"));
}

// Used by the "Cookie settings" link in the footer to ask again.
export function clearChoice() {
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    // ignore
  }
  window.dispatchEvent(new Event("cookie-choice"));
}

export function trackPageView(path: string) {
  const w = window as GtagWindow;
  if (!loaded || !w.gtag) return;
  w.gtag("event", "page_view", {
    page_path: path,
    page_location: `${window.location.origin}${path}`,
    page_title: document.title,
  });
}