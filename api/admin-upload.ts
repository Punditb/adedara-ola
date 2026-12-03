import type { VercelRequest, VercelResponse } from "@vercel/node";
import { createClient } from "@supabase/supabase-js";
import { randomBytes } from "node:crypto";

const supabase = createClient(
  process.env.SUPABASE_URL || "",
  process.env.SUPABASE_SERVICE_ROLE_KEY || "",
);

const BUCKET = "article-images";
const MAX_BYTES = 4 * 1024 * 1024;

const TYPES: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};

function looksValid(ext: string, data: Buffer): boolean {
  if (ext === "jpg" || ext === "jpeg") return data.subarray(0, 3).toString("hex") === "ffd8ff";
  if (ext === "png") return data.subarray(0, 4).toString("hex") === "89504e47";
  if (ext === "webp") {
    return data.subarray(0, 4).toString("latin1") === "RIFF" && data.subarray(8, 12).toString("latin1") === "WEBP";
  }
  return false;
}

// The browser sends ONE picture as the raw request body (Content-Type: application/octet-stream).
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  try {
    const header = String(req.headers.authorization || "");
    const token = header.startsWith("Bearer ") ? header.slice(7) : "";
    const { data: auth, error: authError } = token
      ? await supabase.auth.getUser(token)
      : { data: { user: null }, error: new Error("no token") };
    if (authError || !auth.user) return res.status(401).json({ error: "Please sign in again." });

    const data = req.body;
    if (!Buffer.isBuffer(data) || data.length === 0) return res.status(400).json({ error: "No picture received." });
    if (data.length > MAX_BYTES) return res.status(413).json({ error: "The picture must be 4MB or smaller." });

    const rawName = String(req.query.name || "image").slice(0, 120);
    const ext = (rawName.split(".").pop() || "").toLowerCase();
    if (!TYPES[ext] || !looksValid(ext, data)) {
      return res.status(400).json({ error: "Only JPG, PNG and WebP pictures are accepted." });
    }

    const safeName = rawName.replace(/[^a-zA-Z0-9._-]+/g, "-").slice(-60);
    const now = new Date();
    const path = `${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, "0")}/${randomBytes(6).toString("hex")}-${safeName}`;

    const { error } = await supabase.storage.from(BUCKET).upload(path, data, { contentType: TYPES[ext], upsert: false });
    if (error) {
      console.error("Article image upload error:", error);
      return res.status(500).json({ error: "Could not upload the picture. Please try again." });
    }

    const { data: publicUrl } = supabase.storage.from(BUCKET).getPublicUrl(path);
    return res.status(200).json({ success: true, url: publicUrl.publicUrl });
  } catch (error) {
    console.error("Admin upload handler error:", error);
    return res.status(500).json({ error: "Something went wrong. Please try again." });
  }
}