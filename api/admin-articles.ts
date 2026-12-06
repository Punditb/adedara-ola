import type { VercelRequest, VercelResponse } from "@vercel/node";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.SUPABASE_URL || "",
  process.env.SUPABASE_SERVICE_ROLE_KEY || "",
);

const TABLE = "insight_articles";
const IMAGE_PREFIX = `${process.env.SUPABASE_URL || ""}/storage/v1/object/public/article-images/`;

const CATEGORIES = [
  "Land & Titles",
  "Approvals & Compliance",
  "Investing",
  "Building & Construction",
  "Property Management",
  "Market & Economics",
  "Company News",
];
const AUDIENCES = ["Landowners", "Investors", "Developers", "Everyone"];
const SERVICES = [
  "Real Estate Economics",
  "Land and Building Documentation",
  "Project Construction",
  "Real Estate Consulting",
  "Project Planning",
  "Refurbishment",
  "None",
];

type Json = Record<string, unknown>;

async function requireUser(req: VercelRequest) {
  const header = String(req.headers.authorization || "");
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!token) return null;
  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data.user) return null;
  return data.user;
}

const text = (value: unknown, max: number) => String(value ?? "").trim().slice(0, max);

// ---------- article body: keep only the shapes the website knows how to show ----------
const BLOCKS = new Set([
  "paragraph",
  "heading",
  "bulletList",
  "orderedList",
  "listItem",
  "blockquote",
  "hardBreak",
  "horizontalRule",
  "image",
  "callout",
]);
const MARKS = new Set(["bold", "italic", "underline", "link"]);

function cleanMarks(marks: unknown): Json[] | undefined {
  if (!Array.isArray(marks)) return undefined;
  const out: Json[] = [];
  for (const mark of marks) {
    const m = (mark ?? {}) as Json;
    const type = String(m.type || "");
    if (!MARKS.has(type)) continue;
    if (type === "link") {
      const href = String(((m.attrs ?? {}) as Json).href ?? "");
      if (!/^(https?:\/\/|mailto:)/i.test(href)) continue;
      out.push({ type, attrs: { href: href.slice(0, 500) } });
    } else {
      out.push({ type });
    }
  }
  return out.length ? out : undefined;
}

function cleanNode(input: unknown, depth: number): Json | null {
  if (!input || typeof input !== "object" || depth > 8) return null;
  const node = input as Json;
  const type = String(node.type || "");

  if (type === "text") {
    const value = String(node.text ?? "");
    if (!value) return null;
    const marks = cleanMarks(node.marks);
    return { type: "text", text: value.slice(0, 5000), ...(marks ? { marks } : {}) };
  }
  if (!BLOCKS.has(type)) return null;

  const out: Json = { type };
  const attrs = (node.attrs ?? {}) as Json;
  if (type === "heading") out.attrs = { level: Number(attrs.level) === 3 ? 3 : 2 };
  if (type === "callout") {
    out.attrs = { tone: ["tip", "warning", "note"].includes(String(attrs.tone)) ? attrs.tone : "tip" };
  }
  if (type === "image") {
    const src = String(attrs.src ?? "");
    if (!src.startsWith(IMAGE_PREFIX)) return null;
    out.attrs = { src, alt: text(attrs.alt, 200), title: text(attrs.title, 200) };
    return out;
  }
  if (Array.isArray(node.content)) {
    const content = node.content.map((child) => cleanNode(child, depth + 1)).filter(Boolean) as Json[];
    if (content.length) out.content = content;
  }
  return out;
}

function cleanDoc(input: unknown): Json | null {
  const doc = (input ?? {}) as Json;
  if (doc.type !== "doc" || !Array.isArray(doc.content)) return null;
  const content = doc.content.map((node) => cleanNode(node, 1)).filter(Boolean) as Json[];
  const result = { type: "doc", content };
  return JSON.stringify(result).length > 200_000 ? null : result;
}

function buildRecord(input: Json): { error: string } | { record: Json } {
  const title = text(input.title, 110);
  if (title.length < 5) return { error: "Please add a title (at least 5 characters)." };

  const slug = text(input.slug, 80).toLowerCase();
  if (slug.length < 3 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    return { error: "The web address ending may use only small letters, numbers and hyphens (for example: verify-land-documents-lagos)." };
  }

  const status = input.status === "published" ? "published" : "draft";
  const excerpt = text(input.excerpt, 200);
  const category = text(input.category, 60);
  const audience = text(input.audience, 30) || "Everyone";
  const service = text(input.related_service, 60) || "None";
  if (!CATEGORIES.includes(category)) return { error: "Please choose a category." };
  if (!AUDIENCES.includes(audience)) return { error: "Please choose who the article is written for." };
  if (!SERVICES.includes(service)) return { error: "Please choose a matching service." };

  const body = cleanDoc(input.body);
  if (!body) return { error: "The article text could not be read. Please reload the page and try again." };
  const hasText = JSON.stringify(body).includes('"text"');

  if (status === "published") {
    if (excerpt.length < 20) return { error: "Add a short summary (at least 20 characters) before publishing." };
    if (!hasText) return { error: "The article is empty. Add some text before publishing." };
  }

  const takeaways = (Array.isArray(input.key_takeaways) ? input.key_takeaways : [])
    .map((point) => text(point, 200))
    .filter(Boolean)
    .slice(0, 6);

  const faqs = (Array.isArray(input.faqs) ? input.faqs : [])
    .map((item) => ({
      question: text((item as Json)?.question, 200),
      answer: text((item as Json)?.answer, 1500),
    }))
    .filter((item) => item.question && item.answer)
    .slice(0, 10);

  const cover = text(input.cover_image, 500);
  if (cover && !cover.startsWith(IMAGE_PREFIX)) return { error: "The cover image must be uploaded through the editor." };

  let publishedAt: string | null = null;
  if (input.published_at) {
    const date = new Date(String(input.published_at));
    if (Number.isNaN(date.getTime())) return { error: "The publish date is not valid." };
    publishedAt = date.toISOString();
  }
  if (status === "published" && !publishedAt) publishedAt = new Date().toISOString();

  return {
    record: {
      title,
      slug,
      excerpt,
      category,
      audience,
      key_takeaways: takeaways,
      body,
      faqs,
      related_service: service,
      cover_image: cover || null,
      cover_alt: text(input.cover_alt, 200) || null,
      author: text(input.author, 80) || "Adedara Ola & Co.",
      status,
      published_at: publishedAt,
      seo_title: text(input.seo_title, 60) || null,
      seo_description: text(input.seo_description, 160) || null,
    },
  };
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  try {
    const user = await requireUser(req);
    if (!user) return res.status(401).json({ error: "Please sign in again." });

    if (req.method === "GET") {
      const id = String(req.query.id || "");
      if (id) {
        const { data, error } = await supabase.from(TABLE).select("*").eq("id", id).maybeSingle();
        if (error || !data) return res.status(404).json({ error: "Article not found." });
        return res.status(200).json({ article: data });
      }
      const { data, error } = await supabase
        .from(TABLE)
        .select("id, slug, title, category, status, published_at, updated_at")
        .order("updated_at", { ascending: false });
      if (error) {
        console.error("Admin list error:", error);
        return res.status(500).json({ error: "Could not load the articles." });
      }
      return res.status(200).json({ articles: data ?? [] });
    }

    if (req.method === "POST") {
      const input = ((req.body ?? {}) as Json).article as Json | undefined;
      if (!input) return res.status(400).json({ error: "Nothing to save." });

      const built = buildRecord(input);
      if ("error" in built) return res.status(400).json({ error: built.error });

      const id = String(input.id || "");
      const query = id
        ? supabase.from(TABLE).update(built.record).eq("id", id)
        : supabase.from(TABLE).insert(built.record);
      const { data, error } = await query.select("id, slug").single();

      if (error) {
        if (error.code === "23505") {
          return res.status(409).json({ error: "Another article already uses that web address. Change the ending and save again." });
        }
        console.error("Admin save error:", error);
        return res.status(500).json({ error: "Could not save the article. Please try again." });
      }
      return res.status(200).json({ success: true, id: data.id, slug: data.slug });
    }

    if (req.method === "DELETE") {
      const id = String(req.query.id || "");
      if (!id) return res.status(400).json({ error: "Missing article." });
      const { error } = await supabase.from(TABLE).delete().eq("id", id);
      if (error) {
        console.error("Admin delete error:", error);
        return res.status(500).json({ error: "Could not delete the article." });
      }
      return res.status(200).json({ success: true });
    }

    return res.status(405).json({ error: "Method not allowed" });
  } catch (error) {
    console.error("Admin articles handler error:", error);
    return res.status(500).json({ error: "Something went wrong. Please try again." });
  }
}