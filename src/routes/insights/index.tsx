import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowRight, Calendar } from "lucide-react";
import { SiteLayout, PageHero, CTASection } from "@/components/site/Layout";
import { ArticleTile } from "@/components/site/BrandTile";
import { fetchArticles, formatDate } from "@/lib/articles";

export const Route = createFileRoute("/insights/")({
  loader: async () => ({ articles: await fetchArticles() }),
  head: () => ({
    meta: [
      { title: "Insights | Land, Approvals, Building and Investing in Lagos | Adedara Ola & Co." },
      {
        name: "description",
        content:
          "Clear, practical guides for landowners and investors in Lagos: land documents, building approvals, construction costs and property returns.",
      },
      { property: "og:title", content: "Insights | Adedara Ola & Co." },
      { property: "og:url", content: "https://adedaraolaandco.com/insights" },
    ],
    links: [{ rel: "canonical", href: "https://adedaraolaandco.com/insights" }],
  }),
  component: InsightsPage,
});

function InsightsPage() {
  const { articles } = Route.useLoaderData();
  const [active, setActive] = useState("All");
  const categories = ["All", ...Array.from(new Set(articles.map((article) => article.category)))];
  const shown = active === "All" ? articles : articles.filter((article) => article.category === active);

  return (
    <SiteLayout>
      <PageHero
        eyebrow="Insights"
        title="Straight Answers for Landowners and Investors"
        subtitle="Practical guides on land documents, building approvals, construction and property returns, written from real experience in Lagos."
      />

      <section className="container-x py-12 md:py-16">
        {articles.length === 0 ? (
          <p className="text-muted-foreground">New articles are on the way.</p>
        ) : (
          <>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Filter articles by category">
              {categories.map((category) => (
                <button
                  key={category}
                  type="button"
                  onClick={() => setActive(category)}
                  aria-pressed={active === category}
                  className={`rounded-full border px-4 py-1.5 text-sm font-medium transition-colors ${
                    active === category
                      ? "border-navy bg-navy text-white"
                      : "border-border bg-white text-secondary hover:border-primary hover:text-navy"
                  }`}
                >
                  {category}
                </button>
              ))}
            </div>

            <div className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {shown.map((post) => (
                <Link
                  key={post.slug}
                  to="/insights/$slug"
                  params={{ slug: post.slug }}
                  className="group overflow-hidden rounded-xl border border-border bg-white transition-all hover:shadow-[var(--shadow-card)]"
                >
                  <div className="relative aspect-[4/3] overflow-hidden">
                    {post.cover_image ? (
                      <img
                        src={post.cover_image}
                        alt={post.cover_alt || post.title}
                        loading="lazy"
                        className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    ) : (
                      <ArticleTile tag={post.category} />
                    )}
                  </div>
                  <div className="p-6">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold uppercase tracking-wider text-primary">{post.category}</span>
                      {post.audience !== "Everyone" && (
                        <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-secondary">
                          For {post.audience.toLowerCase()}
                        </span>
                      )}
                    </div>
                    <h2 className="mt-2 font-display text-lg font-semibold leading-snug text-navy">{post.title}</h2>
                    <p className="mt-2 text-sm text-muted-foreground">{post.excerpt}</p>
                    <div className="mt-4 flex items-center justify-between text-xs text-muted-foreground">
                      <span className="flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5" />
                        {formatDate(post.published_at)}
                      </span>
                      <span className="flex items-center gap-1 font-semibold text-primary">
                        Read <ArrowRight className="h-3.5 w-3.5" />
                      </span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </>
        )}
      </section>

      <CTASection />
    </SiteLayout>
  );
}