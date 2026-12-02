import { supabase } from "@/lib/supabase";

export type RichMark = { type: string; attrs?: Record<string, unknown> };
export type RichNode = {
  type: string;
  attrs?: Record<string, unknown>;
  content?: RichNode[];
  text?: string;
  marks?: RichMark[];
};

export type ArticleSummary = {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  category: string;
  audience: string;
  cover_image: string | null;
  cover_alt: string | null;
  author: string;
  published_at: string;
  related_service: string;
};

export type Article = ArticleSummary & {
  key_takeaways: string[];
  body: RichNode;
  faqs: { question: string; answer: string }[];
  updated_at: string;
  seo_title: string | null;
  seo_description: string | null;
};

const SUMMARY =
  "id, slug, title, excerpt, category, audience, cover_image, cover_alt, author, published_at, related_service";
const FULL = `${SUMMARY}, key_takeaways, body, faqs, updated_at, seo_title, seo_description`;

// Where each "matching service" button should go. Services without their own page go to the overview.
export const SERVICE_LINKS: Record<string, string> = {
  "Real Estate Economics": "/services/real-estate-economics",
  "Land and Building Documentation": "/services/land-and-building-documentation",
  "Project Construction": "/services/project-construction",
  "Real Estate Consulting": "/services",
  "Project Planning": "/services",
  Refurbishment: "/services",
};

export async function fetchArticles(): Promise<ArticleSummary[]> {
  const { data, error } = await supabase
    .from("insight_articles")
    .select(SUMMARY)
    .order("published_at", { ascending: false });
  if (error) {
    console.error("Could not load articles:", error.message);
    return [];
  }
  return (data ?? []) as unknown as ArticleSummary[];
}

export async function fetchLatestArticles(limit = 3): Promise<ArticleSummary[]> {
  const { data, error } = await supabase
    .from("insight_articles")
    .select(SUMMARY)
    .order("published_at", { ascending: false })
    .limit(limit);
  if (error) {
    console.error("Could not load latest articles:", error.message);
    return [];
  }
  return (data ?? []) as unknown as ArticleSummary[];
}

export async function fetchArticle(slug: string): Promise<Article | null> {
  const { data, error } = await supabase.from("insight_articles").select(FULL).eq("slug", slug).maybeSingle();
  if (error) {
    console.error("Could not load article:", error.message);
    return null;
  }
  return (data as unknown as Article) ?? null;
}

export async function fetchArticlesByService(service: string, limit = 2): Promise<ArticleSummary[]> {
  const { data, error } = await supabase
    .from("insight_articles")
    .select(SUMMARY)
    .eq("related_service", service)
    .order("published_at", { ascending: false })
    .limit(limit);
  if (error) {
    console.error("Could not load related articles:", error.message);
    return [];
  }
  return (data ?? []) as unknown as ArticleSummary[];
}

// Same category first, then the newest of the rest.
export async function fetchRelated(article: Article, limit = 3): Promise<ArticleSummary[]> {
  const { data } = await supabase
    .from("insight_articles")
    .select(SUMMARY)
    .neq("slug", article.slug)
    .order("published_at", { ascending: false })
    .limit(20);
  const rest = (data ?? []) as unknown as ArticleSummary[];
  const same = rest.filter((item) => item.category === article.category);
  const other = rest.filter((item) => item.category !== article.category);
  return [...same, ...other].slice(0, limit);
}

function plainText(node: RichNode): string {
  if (node.type === "text") return node.text ?? "";
  return (node.content ?? []).map(plainText).join(" ");
}

export function readingMinutes(body: RichNode): number {
  const words = plainText(body).split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 200));
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Africa/Lagos",
  });
}