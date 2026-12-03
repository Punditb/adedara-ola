import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";
import Placeholder from "@tiptap/extension-placeholder";
import {
  Bold,
  Eye,
  EyeOff,
  Heading2,
  Heading3,
  ImagePlus,
  Info,
  Italic,
  Lightbulb,
  Link2,
  List,
  ListOrdered,
  Plus,
  Quote,
  Redo2,
  Trash2,
  TriangleAlert,
  Undo2,
  X,
} from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { Callout } from "@/components/admin/callout";
import { ArticleBody } from "@/components/site/ArticleBody";
import { adminFetch } from "@/lib/admin-client";
import type { RichNode } from "@/lib/articles";

export const Route = createFileRoute("/admin/edit")({
  validateSearch: (search: Record<string, unknown>): { id?: string } => ({
    id: typeof search.id === "string" ? search.id : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Write an article | Adedara Ola & Co." },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: EditPage,
});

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

type Faq = { question: string; answer: string };
type FormState = {
  id?: string;
  title: string;
  slug: string;
  excerpt: string;
  category: string;
  audience: string;
  key_takeaways: string[];
  faqs: Faq[];
  related_service: string;
  cover_image: string;
  cover_alt: string;
  author: string;
  published_at: string;
  status: "draft" | "published";
  seo_title: string;
  seo_description: string;
};

const EMPTY: FormState = {
  title: "",
  slug: "",
  excerpt: "",
  category: "Land & Titles",
  audience: "Everyone",
  key_takeaways: [],
  faqs: [],
  related_service: "None",
  cover_image: "",
  cover_alt: "",
  author: "Adedara Ola & Co.",
  published_at: "",
  status: "draft",
  seo_title: "",
  seo_description: "",
};

const field =
  "mt-1.5 w-full rounded-md border border-border bg-white px-3 py-2.5 text-sm focus:outline-none focus:border-primary";
const label = "block text-sm font-semibold text-navy";
const hint = "mt-1 text-xs text-muted-foreground";

function slugify(value: string) {
  return value
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 80);
}

function toLocalInput(iso: string | null) {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

// Shrinks a picture to at most 1600px wide and turns it into a light WebP file before uploading.
async function prepareImage(file: File): Promise<{ blob: Blob; name: string }> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / bitmap.width);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const blob: Blob | null = await new Promise((resolve) => canvas.toBlob(resolve, "image/webp", 0.82));
  if (!blob) throw new Error("Could not prepare the picture.");
  if (blob.size > 4 * 1024 * 1024) throw new Error("The picture is still over 4MB after shrinking. Please use a smaller one.");
  return { blob, name: `${file.name.replace(/\.[^.]+$/, "") || "image"}.webp` };
}

async function uploadImage(file: File): Promise<string> {
  const { blob, name } = await prepareImage(file);
  const response = await adminFetch(`/api/admin-upload?name=${encodeURIComponent(name)}`, {
    method: "POST",
    headers: { "Content-Type": "application/octet-stream" },
    body: blob,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Upload failed.");
  return data.url as string;
}

function EditPage() {
  const { id } = Route.useSearch();
  return (
    <AdminShell>
      <ArticleEditor id={id} />
    </AdminShell>
  );
}

function ToolButton({
  label: text,
  active,
  onClick,
  children,
}: {
  label: string;
  active?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      title={text}
      aria-label={text}
      aria-pressed={active}
      onClick={onClick}
      className={`rounded-md p-2 transition-colors ${
        active ? "bg-primary text-primary-foreground" : "text-secondary hover:bg-muted hover:text-navy"
      }`}
    >
      {children}
    </button>
  );
}

function ArticleEditor({ id }: { id?: string }) {
  const [form, setForm] = useState<FormState>(EMPTY);
  const [slugTouched, setSlugTouched] = useState(Boolean(id));
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(Boolean(id));
  const [notice, setNotice] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [preview, setPreview] = useState(false);
  const [initialBody, setInitialBody] = useState<RichNode | null>(null);
  const pictureInput = useRef<HTMLInputElement>(null);
  const coverInput = useRef<HTMLInputElement>(null);

  const editor = useEditor({
    immediatelyRender: false,
    shouldRerenderOnTransaction: true,
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
        link: { openOnClick: false, autolink: false },
        code: false,
        codeBlock: false,
        strike: false,
        horizontalRule: false,
      }),
      Image,
      Callout,
      Placeholder.configure({
        placeholder: "Start writing here. Use the buttons above for headings, lists, links, pictures and tip boxes.",
      }),
    ],
    editorProps: { attributes: { class: "article-body" } },
    onUpdate: () => setDirty(true),
  });

  // Load an existing article
  useEffect(() => {
    if (!id) return;
    (async () => {
      const response = await adminFetch(`/api/admin-articles?id=${encodeURIComponent(id)}`);
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setNotice({ kind: "error", text: data.error || "Could not load the article." });
        setLoading(false);
        return;
      }
      const a = data.article;
      setForm({
        id: a.id,
        title: a.title,
        slug: a.slug,
        excerpt: a.excerpt,
        category: a.category,
        audience: a.audience,
        key_takeaways: a.key_takeaways ?? [],
        faqs: a.faqs ?? [],
        related_service: a.related_service,
        cover_image: a.cover_image ?? "",
        cover_alt: a.cover_alt ?? "",
        author: a.author,
        published_at: toLocalInput(a.published_at),
        status: a.status,
        seo_title: a.seo_title ?? "",
        seo_description: a.seo_description ?? "",
      });
      setInitialBody(a.body);
      setLoading(false);
    })();
  }, [id]);

  useEffect(() => {
    if (editor && initialBody) {
      editor.commands.setContent(initialBody);
      setTimeout(() => setDirty(false), 0);
    }
  }, [editor, initialBody]);

  // Warn before leaving with unsaved work
  useEffect(() => {
    if (!dirty) return;
    const handler = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
    setDirty(true);
  }

  function onTitle(value: string) {
    setForm((prev) => ({ ...prev, title: value, slug: slugTouched ? prev.slug : slugify(value) }));
    setDirty(true);
  }

  async function save(status: "draft" | "published") {
    if (!editor) return;
    setBusy(true);
    setNotice(null);
    try {
      const publishedAt =
        form.published_at || status === "published" ? form.published_at || toLocalInput(new Date().toISOString()) : "";
      const payload = {
        ...form,
        status,
        published_at: publishedAt ? new Date(publishedAt).toISOString() : null,
        body: editor.getJSON(),
      };
      const response = await adminFetch("/api/admin-articles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ article: payload }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Could not save.");
      setForm((prev) => ({ ...prev, id: data.id, slug: data.slug, status, published_at: publishedAt }));
      window.history.replaceState(null, "", `/admin/edit?id=${data.id}`);
      setDirty(false);
      setNotice({ kind: "ok", text: status === "published" ? "Saved and published." : "Draft saved." });
    } catch (err) {
      setNotice({ kind: "error", text: err instanceof Error ? err.message : "Could not save." });
    } finally {
      setBusy(false);
    }
  }

  async function onPickPicture(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !editor) return;
    setNotice({ kind: "ok", text: "Uploading picture..." });
    try {
      const url = await uploadImage(file);
      const alt = window.prompt("Describe the picture in a few words (helps accessibility and Google):", "") ?? "";
      editor.chain().focus().setImage({ src: url, alt }).run();
      setNotice(null);
    } catch (err) {
      setNotice({ kind: "error", text: err instanceof Error ? err.message : "Upload failed." });
    }
  }

  async function onPickCover(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setNotice({ kind: "ok", text: "Uploading cover image..." });
    try {
      const url = await uploadImage(file);
      update("cover_image", url);
      setNotice(null);
    } catch (err) {
      setNotice({ kind: "error", text: err instanceof Error ? err.message : "Upload failed." });
    }
  }

  function addLink() {
    if (!editor) return;
    const previous = (editor.getAttributes("link").href as string | undefined) ?? "https://";
    const url = window.prompt("Web address (start with https://). Leave empty to remove the link.", previous);
    if (url === null) return;
    if (url.trim() === "") {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
    } else {
      editor.chain().focus().extendMarkRange("link").setLink({ href: url.trim() }).run();
    }
  }

  function addBox(tone: "tip" | "warning" | "note") {
    editor?.chain().focus().wrapIn("callout", { tone }).run();
  }

  if (loading) return <p className="text-muted-foreground">Loading the article...</p>;

  const future = form.published_at && new Date(form.published_at) > new Date();
  const isLive = form.status === "published";
  const takeaways = form.key_takeaways.filter(Boolean);

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-2xl font-bold text-navy">{id || form.id ? "Edit article" : "New article"}</h1>
        <a href="/admin" className="text-sm font-semibold text-primary hover:underline">Back to all articles</a>
      </div>

      {notice && (
        <p
          role="status"
          className={`mt-4 rounded-md px-4 py-3 text-sm font-medium ${
            notice.kind === "ok" ? "bg-green-50 text-green-800" : "bg-red-50 text-red-700"
          }`}
        >
          {notice.text}
        </p>
      )}

      <div className="mt-6 grid gap-8 lg:grid-cols-[1fr,320px]">
        {/* ---------- Main column ---------- */}
        <div className="space-y-6">
          <div>
            <label htmlFor="title" className={label}>Title</label>
            <input
              id="title"
              value={form.title}
              onChange={(e) => onTitle(e.target.value)}
              maxLength={110}
              className={`${field} text-lg font-semibold`}
              placeholder="Write the question or worry your reader recognises"
            />
            <p className={hint}>{form.title.length}/110. Under 70 characters shows fully on Google.</p>
          </div>

          <div>
            <label htmlFor="slug" className={label}>Web address ending</label>
            <div className="mt-1.5 flex items-center gap-2 text-sm text-muted-foreground">
              <span className="shrink-0">adedaraolaandco.com/insights/</span>
              <input
                id="slug"
                value={form.slug}
                onChange={(e) => {
                  setSlugTouched(true);
                  update("slug", slugify(e.target.value));
                }}
                className="w-full rounded-md border border-border bg-white px-3 py-2 text-sm focus:outline-none focus:border-primary"
              />
            </div>
            <p className={hint}>Fills in from the title. Changing it later breaks old links, so keep it once the article is live.</p>
          </div>

          <div>
            <label htmlFor="excerpt" className={label}>Short summary</label>
            <textarea
              id="excerpt"
              rows={3}
              value={form.excerpt}
              maxLength={200}
              onChange={(e) => update("excerpt", e.target.value)}
              className={field}
            />
            <p className={hint}>{form.excerpt.length}/200. One or two sentences that make someone want to read.</p>
          </div>

          <div>
            <p className={label}>Key takeaways</p>
            <p className={hint}>Three to six short points. They appear in a box at the top of the article.</p>
            <div className="mt-2 space-y-2">
              {form.key_takeaways.map((point, index) => (
                <div key={index} className="flex gap-2">
                  <input
                    value={point}
                    maxLength={200}
                    onChange={(e) => {
                      const next = [...form.key_takeaways];
                      next[index] = e.target.value;
                      update("key_takeaways", next);
                    }}
                    className="w-full rounded-md border border-border bg-white px-3 py-2 text-sm focus:outline-none focus:border-primary"
                  />
                  <button
                    type="button"
                    aria-label="Remove this point"
                    onClick={() => update("key_takeaways", form.key_takeaways.filter((_, i) => i !== index))}
                    className="rounded-md p-2 text-red-600 hover:bg-red-50"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
            {form.key_takeaways.length < 6 && (
              <button
                type="button"
                onClick={() => update("key_takeaways", [...form.key_takeaways, ""])}
                className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
              >
                <Plus className="h-4 w-4" /> Add a point
              </button>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between">
              <p className={label}>Article</p>
              <button
                type="button"
                onClick={() => setPreview((v) => !v)}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
              >
                {preview ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                {preview ? "Back to writing" : "Preview"}
              </button>
            </div>

            {/* The editor stays mounted (hidden) so nothing is lost when you preview */}
            <div className={preview ? "hidden" : "mt-2 overflow-hidden rounded-xl border border-border bg-white"}>
              <div className="flex flex-wrap items-center gap-1 border-b border-border bg-muted/40 p-2">
                <ToolButton label="Bold" active={editor?.isActive("bold")} onClick={() => editor?.chain().focus().toggleBold().run()}><Bold className="h-4 w-4" /></ToolButton>
                <ToolButton label="Italic" active={editor?.isActive("italic")} onClick={() => editor?.chain().focus().toggleItalic().run()}><Italic className="h-4 w-4" /></ToolButton>
                <ToolButton label="Heading" active={editor?.isActive("heading", { level: 2 })} onClick={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()}><Heading2 className="h-4 w-4" /></ToolButton>
                <ToolButton label="Sub-heading" active={editor?.isActive("heading", { level: 3 })} onClick={() => editor?.chain().focus().toggleHeading({ level: 3 }).run()}><Heading3 className="h-4 w-4" /></ToolButton>
                <ToolButton label="Bullet list" active={editor?.isActive("bulletList")} onClick={() => editor?.chain().focus().toggleBulletList().run()}><List className="h-4 w-4" /></ToolButton>
                <ToolButton label="Numbered list" active={editor?.isActive("orderedList")} onClick={() => editor?.chain().focus().toggleOrderedList().run()}><ListOrdered className="h-4 w-4" /></ToolButton>
                <ToolButton label="Quote" active={editor?.isActive("blockquote")} onClick={() => editor?.chain().focus().toggleBlockquote().run()}><Quote className="h-4 w-4" /></ToolButton>
                <ToolButton label="Link" active={editor?.isActive("link")} onClick={addLink}><Link2 className="h-4 w-4" /></ToolButton>
                <ToolButton label="Picture" onClick={() => pictureInput.current?.click()}><ImagePlus className="h-4 w-4" /></ToolButton>
                <span className="mx-1 h-5 w-px bg-border" />
                <ToolButton label="Tip box" active={editor?.isActive("callout", { tone: "tip" })} onClick={() => addBox("tip")}><Lightbulb className="h-4 w-4" /></ToolButton>
                <ToolButton label="Watch-out box" active={editor?.isActive("callout", { tone: "warning" })} onClick={() => addBox("warning")}><TriangleAlert className="h-4 w-4" /></ToolButton>
                <ToolButton label="Good-to-know box" active={editor?.isActive("callout", { tone: "note" })} onClick={() => addBox("note")}><Info className="h-4 w-4" /></ToolButton>
                {editor?.isActive("callout") && (
                  <button
                    type="button"
                    onClick={() => editor.chain().focus().lift("callout").run()}
                    className="rounded-md px-2 py-1 text-xs font-semibold text-red-600 hover:bg-red-50"
                  >
                    Remove box
                  </button>
                )}
                <span className="mx-1 h-5 w-px bg-border" />
                <ToolButton label="Undo" onClick={() => editor?.chain().focus().undo().run()}><Undo2 className="h-4 w-4" /></ToolButton>
                <ToolButton label="Redo" onClick={() => editor?.chain().focus().redo().run()}><Redo2 className="h-4 w-4" /></ToolButton>
              </div>
              <div className="editor-surface">
                <EditorContent editor={editor} />
              </div>
            </div>
            <input ref={pictureInput} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={onPickPicture} />

            {preview && (
              <div className="mt-2 rounded-2xl border border-border bg-white p-6 md:p-8">
                <p className="text-xs font-semibold uppercase tracking-wider text-primary">{form.category}</p>
                <h2 className="mt-2 font-display text-3xl font-bold text-navy">{form.title || "Untitled article"}</h2>
                <p className="mt-2 text-muted-foreground">{form.excerpt}</p>
                {takeaways.length > 0 && (
                  <div className="mt-6 rounded-2xl border border-border bg-[var(--surface)] p-6">
                    <p className="font-display font-semibold text-navy">Key takeaways</p>
                    <ul className="mt-3 list-disc space-y-2 pl-5 text-secondary">
                      {takeaways.map((point) => <li key={point}>{point}</li>)}
                    </ul>
                  </div>
                )}
                <div className="mt-8">{editor && <ArticleBody body={editor.getJSON() as RichNode} />}</div>
              </div>
            )}
          </div>

          <div>
            <p className={label}>Questions and answers (optional)</p>
            <p className={hint}>Real questions your readers ask. They appear at the end of the article.</p>
            <div className="mt-2 space-y-3">
              {form.faqs.map((faq, index) => (
                <div key={index} className="rounded-xl border border-border bg-white p-4">
                  <div className="flex gap-2">
                    <input
                      value={faq.question}
                      placeholder="Question"
                      maxLength={200}
                      onChange={(e) => {
                        const next = [...form.faqs];
                        next[index] = { ...faq, question: e.target.value };
                        update("faqs", next);
                      }}
                      className="w-full rounded-md border border-border bg-white px-3 py-2 text-sm font-semibold focus:outline-none focus:border-primary"
                    />
                    <button
                      type="button"
                      aria-label="Remove this question"
                      onClick={() => update("faqs", form.faqs.filter((_, i) => i !== index))}
                      className="rounded-md p-2 text-red-600 hover:bg-red-50"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <textarea
                    value={faq.answer}
                    rows={3}
                    placeholder="Answer"
                    maxLength={1500}
                    onChange={(e) => {
                      const next = [...form.faqs];
                      next[index] = { ...faq, answer: e.target.value };
                      update("faqs", next);
                    }}
                    className="mt-2 w-full rounded-md border border-border bg-white px-3 py-2 text-sm focus:outline-none focus:border-primary"
                  />
                </div>
              ))}
            </div>
            {form.faqs.length < 10 && (
              <button
                type="button"
                onClick={() => update("faqs", [...form.faqs, { question: "", answer: "" }])}
                className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
              >
                <Plus className="h-4 w-4" /> Add a question
              </button>
            )}
          </div>
        </div>

        {/* ---------- Side column ---------- */}
        <aside className="space-y-5 lg:sticky lg:top-6 lg:h-fit">
          <div className="rounded-2xl border border-border bg-white p-5">
            <p className="font-display font-semibold text-navy">Publish</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Status: <strong className="text-navy">{isLive ? (future ? "Scheduled" : "Live") : "Draft"}</strong>
            </p>
            <label htmlFor="when" className={`${label} mt-4`}>Publish date and time</label>
            <input
              id="when"
              type="datetime-local"
              value={form.published_at}
              onChange={(e) => update("published_at", e.target.value)}
              className={field}
            />
            <p className={hint}>Leave empty to publish immediately. Choose a future time to schedule.</p>

            <div className="mt-4 flex flex-col gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => save("published")}
                className="rounded-md bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-navy disabled:opacity-60"
              >
                {isLive ? "Save changes" : future ? "Schedule" : "Publish now"}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => save("draft")}
                className="rounded-md border border-border bg-white px-4 py-2.5 text-sm font-semibold text-navy transition-colors hover:bg-muted disabled:opacity-60"
              >
                {isLive ? "Move back to draft" : "Save draft"}
              </button>
              {isLive && form.slug && !future && (
                <a href={`/insights/${form.slug}`} target="_blank" rel="noopener noreferrer" className="text-center text-sm font-semibold text-primary hover:underline">
                  View on the site
                </a>
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-white p-5">
            <label htmlFor="category" className={label}>Category</label>
            <select id="category" value={form.category} onChange={(e) => update("category", e.target.value)} className={field}>
              {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
            </select>

            <label htmlFor="audience" className={`${label} mt-4`}>Written for</label>
            <select id="audience" value={form.audience} onChange={(e) => update("audience", e.target.value)} className={field}>
              {AUDIENCES.map((a) => <option key={a}>{a}</option>)}
            </select>

            <label htmlFor="service" className={`${label} mt-4`}>Matching service</label>
            <select id="service" value={form.related_service} onChange={(e) => update("related_service", e.target.value)} className={field}>
              {SERVICES.map((s) => <option key={s}>{s}</option>)}
            </select>
            <p className={hint}>The button at the end of the article links to this service.</p>

            <label htmlFor="author" className={`${label} mt-4`}>Author</label>
            <input id="author" value={form.author} maxLength={80} onChange={(e) => update("author", e.target.value)} className={field} />
          </div>

          <div className="rounded-2xl border border-border bg-white p-5">
            <p className={label}>Cover image (optional)</p>
            {form.cover_image ? (
              <div className="mt-2">
                <img src={form.cover_image} alt="" className="w-full rounded-lg" />
                <input
                  value={form.cover_alt}
                  placeholder="Describe the image"
                  maxLength={200}
                  onChange={(e) => update("cover_alt", e.target.value)}
                  className={field}
                />
                <button
                  type="button"
                  onClick={() => update("cover_image", "")}
                  className="mt-2 text-sm font-semibold text-red-600 hover:underline"
                >
                  Remove cover image
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => coverInput.current?.click()}
                className="mt-2 inline-flex items-center gap-2 rounded-md border border-border px-3 py-2 text-sm font-semibold text-navy hover:bg-muted"
              >
                <ImagePlus className="h-4 w-4" /> Upload a picture
              </button>
            )}
            <input ref={coverInput} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={onPickCover} />
            <p className={hint}>Without one, the article shows a blue tile with the category icon.</p>
          </div>

          <div className="rounded-2xl border border-border bg-white p-5">
            <p className="font-display font-semibold text-navy">Google (optional)</p>
            <label htmlFor="seo-title" className={`${label} mt-3`}>Google title</label>
            <input id="seo-title" value={form.seo_title} maxLength={60} onChange={(e) => update("seo_title", e.target.value)} className={field} />
            <p className={hint}>{form.seo_title.length}/60. Leave empty to use the article title.</p>
            <label htmlFor="seo-desc" className={`${label} mt-3`}>Google description</label>
            <textarea id="seo-desc" rows={3} value={form.seo_description} maxLength={160} onChange={(e) => update("seo_description", e.target.value)} className={field} />
            <p className={hint}>{form.seo_description.length}/160. Leave empty to use the short summary.</p>
          </div>
        </aside>
      </div>
    </div>
  );
}