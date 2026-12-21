import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { Mail, Phone, MapPin } from "lucide-react";
import logoWhite from "@/assets/logo-white.png";
import { PAGE_VISIBLE } from "@/lib/site-config";
import { analyticsAvailable, clearChoice } from "@/lib/analytics";
import { InstagramIcon, TikTokIcon } from "@/components/site/SocialIcons";

export function Footer() {

  const [email, setEmail] = useState("");
  const [subscribing, setSubscribing] = useState(false);
  const [subscribeMessage, setSubscribeMessage] = useState("");

  async function handleSubscribe(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubscribing(true);
    setSubscribeMessage("");

    try {
      const response = await fetch("/api/subscribe", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Subscription failed");
      }

      setSubscribeMessage("Thank you for subscribing.");
      setEmail("");
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Subscription failed. Please try again.";

      setSubscribeMessage(message);
    } finally {
      setSubscribing(false);
    }
  }

  return (
    <footer className="bg-[var(--navy)] text-white/80 mt-24">
      <div className="container-x py-16 grid gap-12 md:grid-cols-2 lg:grid-cols-5">
        <div className="lg:col-span-2">
          <div>
            <img src={logoWhite} alt="Adedara Ola & Co." className="h-12 w-auto" />
          </div>
          <p className="mt-5 text-sm leading-relaxed max-w-sm">
            Adedara Ola & Co. — Real estate developers, project planners, property
            consultants and managers building sustainable value across Nigeria.
          </p>
          <p className="mt-3 font-display text-base italic text-white">
            ....value driven by excellence
          </p>
          <div className="mt-5 flex gap-3">
            <a
              href="https://www.instagram.com/adedaraolaandco1"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Adedara Ola & Co. on Instagram"
              className="flex h-10 w-10 items-center justify-center rounded-md border border-white/15 text-white/80 transition-colors hover:border-sky-soft hover:bg-sky-soft hover:text-navy"
            >
              <InstagramIcon className="h-5 w-5" />
            </a>
            <a
              href="https://www.tiktok.com/@adedara.ola.co.rea"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Adedara Ola & Co. on TikTok"
              className="flex h-10 w-10 items-center justify-center rounded-md border border-white/15 text-white/80 transition-colors hover:border-sky-soft hover:bg-sky-soft hover:text-navy"
            >
              <TikTokIcon className="h-5 w-5" />
            </a>
          </div>
          <form className="mt-6 flex gap-2 max-w-sm" onSubmit={handleSubscribe}>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Your email"
              className="flex-1 rounded-md bg-white/10 border border-white/15 px-3 py-2.5 text-sm text-white placeholder:text-white/50 focus:outline-none focus:border-sky-soft"
            />
            <button
              disabled={subscribing}
              className="rounded-md   bg-sky-soft px-4 py-2.5 text-sm font-semibold text-navy hover:bg-white disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {subscribing ? "Subscribing..." : "Get Updates"}
            </button>
          </form>
          <p className="mt-2 text-xs text-white/60">
            By subscribing you agree to receive our updates and to our{" "}
            <a href="/privacy" className="underline hover:text-white">Privacy Policy</a>. You can unsubscribe at any time.
          </p>

          {subscribeMessage && (
            <p className="mt-2 text-xs text-white/70">{subscribeMessage}</p>
          )}
        </div>

        <FooterCol
          title="Company"
          links={[
            { to: "/about", label: "About Us" },
            ...(PAGE_VISIBLE.projects ? [{ to: "/projects", label: "Projects" }] : []),
            { to: "/insights", label: "Insights" },
            { to: "/contact", label: "Contact" },
          ]}
        />
        <FooterCol
          title="Services"
          links={[
            { to: "/services/real-estate-economics", label: "Real Estate Economics" },
            { to: "/services/land-and-building-documentation", label: "Land and Building Documentation" },
            { to: "/services/project-construction", label: "Project Construction" },
            { to: "/services", label: "All Services" },
          ]}
        />
        <div>
          <h4 className="font-display font-semibold text-white mb-4 text-sm uppercase tracking-wider">
            Contact
          </h4>
          <ul className="space-y-3 text-sm">
            <li className="flex gap-3">
              <MapPin className="h-4 w-4 mt-0.5 shrink-0 text-sky-soft" />
              <span>42, Ola Street, Itire, Surulere, Lagos, Nigeria</span>
            </li>
            <li className="flex gap-3">
              <Phone className="h-4 w-4 mt-0.5 shrink-0 text-sky-soft" />
              <span>
                <a href="tel:+2347038088610" className="block hover:text-white">+234 703 808 8610</a>
              </span>
            </li>
            <li className="flex gap-3">
              <Mail className="h-4 w-4 mt-0.5 shrink-0 text-sky-soft" />
              <span>
                <a href="mailto:info@adedaraolaandco.com" className="block hover:text-white text-xs">info@adedaraolaandco.com</a>
              </span>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="container-x py-6 flex flex-col md:flex-row items-center justify-between gap-3 text-xs text-white/60">
          <p>© {new Date().getFullYear()} Adedara Ola & Co. · RC 7192962 · All rights reserved.</p>
          <div className="flex gap-6">
            <Link to="/privacy" className="hover:text-white">Privacy Policy</Link>
            <Link to="/terms" className="hover:text-white">Terms of Use</Link>
            {analyticsAvailable && (
              <button type="button" onClick={clearChoice} className="hover:text-white">
                Cookie settings
              </button>
            )}
          </div>
        </div>
      </div>
    </footer>
  );
}

function FooterCol({ title, links }: { title: string; links: { to: string; label: string }[] }) {
  return (
    <div>
      <h4 className="font-display font-semibold text-white mb-4 text-sm uppercase tracking-wider">{title}</h4>
      <ul className="space-y-2.5 text-sm">
        {links.map((l, i) => (
          <li key={i}>
            <Link to={l.to} className="hover:text-white transition-colors">{l.label}</Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
