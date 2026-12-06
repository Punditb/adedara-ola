import { fetchArticles } from "@/lib/articles";
import { createFileRoute } from "@tanstack/react-router";
import type { } from "@tanstack/react-start";
import { PAGE_VISIBLE } from "@/lib/site-config";

const BASE_URL = "https://adedaraolaandco.com";

interface SitemapEntry {
  path: string;
  changefreq?: "weekly" | "monthly";
  priority?: string;
}

export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async () => {
        const allEntries: SitemapEntry[] = [
          { path: "/", changefreq: "weekly", priority: "1.0" },
          { path: "/about", changefreq: "monthly", priority: "0.8" },
          { path: "/services", changefreq: "monthly", priority: "0.9" },
          { path: "/services/real-estate-economics", changefreq: "monthly", priority: "0.8" },
          { path: "/services/land-and-building-documentation", changefreq: "monthly", priority: "0.8" },
          { path: "/services/project-construction", changefreq: "monthly", priority: "0.8" },
          { path: "/projects", changefreq: "weekly", priority: "0.8" },
          { path: "/investors", changefreq: "monthly", priority: "0.9" },
          { path: "/properties", changefreq: "weekly", priority: "0.8" },
          { path: "/insights", changefreq: "weekly", priority: "0.7" },
          { path: "/associates", changefreq: "monthly", priority: "0.7" },
          { path: "/contact", changefreq: "monthly", priority: "0.6" },
          { path: "/privacy", changefreq: "yearly", priority: "0.3" },
          { path: "/terms", changefreq: "yearly", priority: "0.3" },
        ];

        const hiddenPaths: string[] = [
          ...(PAGE_VISIBLE.projects ? [] : ["/projects"]),
          ...(PAGE_VISIBLE.investors ? [] : ["/investors"]),
          ...(PAGE_VISIBLE.properties ? [] : ["/properties"]),
        ];
        const articleEntries: SitemapEntry[] = (await fetchArticles()).map((article) => ({
          path: `/insights/${article.slug}`,
          changefreq: "monthly",
          priority: "0.6",
        }));
        const entries = [...allEntries, ...articleEntries].filter((e) => !hiddenPaths.includes(e.path));

        const urls = entries.map(
          (e) =>
            `  <url>\n    <loc>${BASE_URL}${e.path}</loc>\n    <changefreq>${e.changefreq}</changefreq>\n    <priority>${e.priority}</priority>\n  </url>`,
        );

        const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>`;

        return new Response(xml, {
          headers: { "Content-Type": "application/xml", "Cache-Control": "public, max-age=3600" },
        });
      },
    },
  },
});