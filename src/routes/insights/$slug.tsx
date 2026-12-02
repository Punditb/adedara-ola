import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowRight, Calendar, ChevronDown, Clock, Info, MessageCircle } from "lucide-react";
import { SiteLayout, PageHero } from "@/components/site/Layout";
import { ArticleTile } from "@/components/site/BrandTile";
import { ArticleBody } from "@/components/site/ArticleBody";
import { SERVICE_LINKS, fetchArticle, fetchRelated, formatDate, readingMinutes } from "@/lib/articles";
import { SITE_ORIGIN } from "@/lib/site-config";

export const Route = createFileRoute("/insights/$slug")({
  loader: async ({ params }) => {
    const article = await fetchArticle(params.slug);
    if (!article) throw notFound();
    const related = await fetchRelated(article, 3);
    return { article, related };
  },
  head: ({ loaderData }) => {
    const a = loaderData?.article;
    if (!a) return { meta: [{ title: "Article | Adedara Ola & Co." }] };
    const url = `${SITE_ORIGIN}/insights/${a.slug}`;
    const title = a.seo_title || a.title;
    const description = a.seo_description || a.excerpt;
    return {
      meta: [
        { title: `${title} | Adedara Ola & Co.` },
        { name: "description", content: description },
        { property: "og:type", content: "article" },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:url", content: url },
        ...(a.cover_image ? [{ property: "og:image", content: a.cover_image }] : []),
      ],
      links: [{ rel: "canonical", href: url }],
      scripts: [
        {
          type: "application/ld+json",
          children: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "Article",
            headline: a.title,
            description,
            datePublished: a.published_at,
            dateModified: a.updated_at,
            mainEntityOfPage: url,
            ...(a.cover_image ? { image: a.cover_image } : {}),
            author: { "@type": "Organization", name: a.author },
            publisher: { "@type": "Organization", name: "Adedara Ola & Co. Limited", url: SITE_ORIGIN },
          }),
        },
      ],
    };
  },
  component: ArticlePage,
});

function ArticlePage() {
  const { article, related } = Route.useLoaderData();
  const serviceLink = SERVICE_LINKS[article.related_service];
  const shareUrl = `https://wa.me/?text=${encodeURIComponent(`${article.title} ${SITE_ORIGIN}/insights/${article.slug}`)}`;

  return (
    <SiteLayout>
      <PageHero eyebrow={article.category} title={article.title} subtitle={article.excerpt} />

      <article className="container-x max-w-3xl py-12 md:py-16">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <Calendar className="h-4 w-4" />
            {formatDate(article.published_at)}
          </span>
          <span className="flex items-center gap-1.5">
            <Clock className="h-4 w-4" />
            {readingMinutes(article.body)} min read
          </span>
          {article.audience !== "Everyone" && <span>For {article.audience.toLowerCase()}</span>}
          <span>By {article.author}</span>
        </div>

        {article.cover_image && (
          <img
            src={article.cover_image}
            alt={article.cover_alt || article.title}
            className="mt-8 w-full rounded-2xl object-cover"
          />
        )}

        {article.key_takeaways.length > 0 && (
          <div className="mt-8 rounded-2xl border border-border bg-[var(--surface)] p-6">
            <p className="font-display font-semibold text-navy">Key takeaways</p>
            <ul className="mt-3 list-disc space-y-2 pl-5 text-secondary">
              {article.key_takeaways.map((point) => (
                <li key={point}>{point}</li>
              ))}
            </ul>
          </div>
        )}

        <div className="mt-10">
          <ArticleBody body={article.body} />
        </div>

        {article.faqs.length > 0 && (
          <section className="mt-12">
            <h2 className="font-display text-2xl font-bold text-navy">Common questions</h2>
            <div className="mt-4 divide-y divide-border rounded-2xl border border-border bg-white px-6">
              {article.faqs.map((faq) => (
                <details key={faq.question} className="py-4">
                  <summary className="flex cursor-pointer items-center justify-between gap-4 font-semibold text-navy">
                    {faq.question}
                    <ChevronDown className="h-5 w-5 shrink-0 text-primary" />
                  </summary>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{faq.answer}</p>
                </details>
              ))}
            </div>
          </section>
        )}

        <div className="mt-12 rounded-2xl bg-navy p-8 text-white">
          <p className="font-display text-xl font-semibold">Need help with this?</p>
          <p className="mt-2 text-white/75">
            Talk to us about your own situation. Your first consultation is free.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link
              to="/book-consultation"
              className="inline-flex items-center gap-2 rounded-md bg-white px-5 py-3 font-semibold text-navy transition-colors hover:bg-sky-soft"
            >
              Book a free consultation <ArrowRight className="h-4 w-4" />
            </Link>
            {serviceLink && (
              <a
                href={serviceLink}
                className="inline-flex items-center gap-2 rounded-md border border-white/40 px-5 py-3 font-semibold text-white transition-colors hover:bg-white/10"
              >
                {article.related_service === "None" ? "Our services" : `About ${article.related_service}`}
              </a>
            )}
            <a
              href={shareUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-md border border-white/40 px-5 py-3 font-semibold text-white transition-colors hover:bg-white/10"
            >
              <MessageCircle className="h-4 w-4" /> Share on WhatsApp
            </a>
          </div>
        </div>

        <p className="mt-6 flex items-start gap-2 text-xs text-muted-foreground">
          <Info className="mt-0.5 h-4 w-4 shrink-0" />
          This article is general information, not legal, financial or valuation advice. Always confirm requirements for your own property with the relevant office or a qualified professional.
        </p>
      </article>

      {related.length > 0 && (
        <section className="bg-[var(--surface)] py-14 md:py-16">
          <div className="container-x">
            <h2 className="font-display text-2xl font-bold text-navy">Keep reading</h2>
            <div className="mt-8 grid gap-6 md:grid-cols-3">
              {related.map((post) => (
                <Link
                  key={post.slug}
                  to="/insights/$slug"
                  params={{ slug: post.slug }}
                  className="group overflow-hidden rounded-xl border border-border bg-white transition-all hover:shadow-[var(--shadow-card)]"
                >
                  <div className="relative aspect-[16/8] overflow-hidden">
                    {post.cover_image ? (
                      <img src={post.cover_image} alt={post.cover_alt || post.title} loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
                    ) : (
                      <ArticleTile tag={post.category} />
                    )}
                  </div>
                  <div className="p-5">
                    <span className="text-xs font-semibold uppercase tracking-wider text-primary">{post.category}</span>
                    <h3 className="mt-1.5 font-display font-semibold leading-snug text-navy">{post.title}</h3>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}
    </SiteLayout>
  );
}