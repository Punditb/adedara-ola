import type { ReactNode } from "react";
import type { RichNode } from "@/lib/articles";

function safeHref(href: string): string | null {
  return /^(https?:\/\/|mailto:|\/)/i.test(href) ? href : null;
}

function plain(node: RichNode): string {
  if (node.type === "text") return node.text ?? "";
  return (node.content ?? []).map(plain).join("");
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 60);
}

function renderInline(node: RichNode, key: number): ReactNode {
  let element: ReactNode = node.text ?? "";
  for (const mark of node.marks ?? []) {
    if (mark.type === "bold") element = <strong>{element}</strong>;
    else if (mark.type === "italic") element = <em>{element}</em>;
    else if (mark.type === "underline") element = <u>{element}</u>;
    else if (mark.type === "link") {
      const href = safeHref(String(mark.attrs?.href ?? ""));
      if (href) {
        element = (
          <a
            href={href}
            className="font-semibold text-primary underline"
            rel="noopener noreferrer"
            target={href.startsWith("http") ? "_blank" : undefined}
          >
            {element}
          </a>
        );
      }
    }
  }
  return <span key={key}>{element}</span>;
}

const CALLOUT = {
  tip: { label: "Tip", box: "border-primary/30 bg-primary/5" },
  warning: { label: "Watch out", box: "border-amber-300 bg-amber-50" },
  note: { label: "Good to know", box: "border-border bg-muted/50" },
} as const;

function renderNode(node: RichNode, key: number): ReactNode {
  const children = (node.content ?? []).map((child, index) => renderNode(child, index));
  switch (node.type) {
    case "text":
      return renderInline(node, key);
    case "paragraph":
      return <p key={key}>{children}</p>;
    case "heading": {
      const id = slugify(plain(node));
      return Number(node.attrs?.level) === 3 ? (
        <h3 key={key} id={id}>{children}</h3>
      ) : (
        <h2 key={key} id={id}>{children}</h2>
      );
    }
    case "bulletList":
      return <ul key={key}>{children}</ul>;
    case "orderedList":
      return <ol key={key}>{children}</ol>;
    case "listItem":
      return <li key={key}>{children}</li>;
    case "blockquote":
      return <blockquote key={key}>{children}</blockquote>;
    case "hardBreak":
      return <br key={key} />;
    case "horizontalRule":
      return <hr key={key} />;
    case "image": {
      const src = String(node.attrs?.src ?? "");
      if (!/^https:\/\//i.test(src)) return null;
      const caption = String(node.attrs?.title ?? "");
      return (
        <figure key={key}>
          <img src={src} alt={String(node.attrs?.alt ?? "")} loading="lazy" />
          {caption && <figcaption>{caption}</figcaption>}
        </figure>
      );
    }
    case "callout": {
      const tone = String(node.attrs?.tone ?? "tip") as keyof typeof CALLOUT;
      const style = CALLOUT[tone] ?? CALLOUT.tip;
      return (
        <aside key={key} className={`rounded-xl border p-5 ${style.box}`}>
          <p className="text-xs font-semibold uppercase tracking-[0.15em] text-primary">{style.label}</p>
          <div className="mt-2">{children}</div>
        </aside>
      );
    }
    default:
      return children.length ? <div key={key}>{children}</div> : null;
  }
}

export function ArticleBody({ body }: { body: RichNode }) {
  return <div className="article-body">{(body.content ?? []).map((node, index) => renderNode(node, index))}</div>;
}