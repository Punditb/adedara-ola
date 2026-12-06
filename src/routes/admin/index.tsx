import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { adminFetch } from "@/lib/admin-client";

export const Route = createFileRoute("/admin/")({
  head: () => ({
    meta: [
      { title: "Staff area | Adedara Ola & Co." },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: AdminPage,
});

type Row = {
  id: string;
  slug: string;
  title: string;
  category: string;
  status: "draft" | "published";
  published_at: string | null;
  updated_at: string;
};

function statusOf(row: Row): { label: string; style: string } {
  if (row.status === "draft") return { label: "Draft", style: "bg-muted text-secondary" };
  if (row.published_at && new Date(row.published_at) > new Date()) {
    return { label: "Scheduled", style: "bg-amber-100 text-amber-800" };
  }
  return { label: "Live", style: "bg-green-100 text-green-800" };
}

function formatDate(iso: string | null) {
  if (!iso) return "-";
  return new Date(iso).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Africa/Lagos",
  });
}

function AdminPage() {
  return (
    <AdminShell>
      <ArticleList />
    </AdminShell>
  );
}

function ArticleList() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState("");

  async function load() {
    setError("");
    try {
      const response = await adminFetch("/api/admin-articles");
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Could not load the articles.");
      setRows(data.articles);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load the articles.");
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function remove(row: Row) {
    if (!window.confirm(`Delete "${row.title}"? This cannot be undone.`)) return;
    const response = await adminFetch(`/api/admin-articles?id=${encodeURIComponent(row.id)}`, { method: "DELETE" });
    if (response.ok) load();
    else setError("Could not delete the article.");
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display text-2xl font-bold text-navy">Articles</h1>
        <a
          href="/admin/edit"
          className="inline-flex items-center gap-2 rounded-md bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-navy"
        >
          <Plus className="h-4 w-4" /> New article
        </a>
      </div>

      {error && <p className="mt-4 text-sm font-medium text-red-600">{error}</p>}
      {!rows && !error && <p className="mt-6 text-muted-foreground">Loading...</p>}
      {rows && rows.length === 0 && <p className="mt-6 text-muted-foreground">No articles yet.</p>}

      {rows && rows.length > 0 && (
        <div className="mt-6 overflow-x-auto rounded-2xl border border-border bg-white">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="border-b border-border text-xs uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-4 py-3">Title</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Publish date</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map((row) => {
                const status = statusOf(row);
                return (
                  <tr key={row.id}>
                    <td className="px-4 py-3 font-medium text-navy">{row.title}</td>
                    <td className="px-4 py-3 text-secondary">{row.category}</td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${status.style}`}>{status.label}</span>
                    </td>
                    <td className="px-4 py-3 text-secondary">{formatDate(row.published_at)}</td>
                    <td className="px-4 py-3 text-right">
                      <a href={`/admin/edit?id=${row.id}`} className="font-semibold text-primary hover:underline">Edit</a>
                      {status.label === "Live" && (
                        <a href={`/insights/${row.slug}`} className="ml-4 font-semibold text-primary hover:underline">View</a>
                      )}
                      <button
                        type="button"
                        onClick={() => remove(row)}
                        className="ml-4 font-semibold text-red-600 hover:underline"
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}