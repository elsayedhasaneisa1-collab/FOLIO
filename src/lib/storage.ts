import "server-only";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

/**
 * Image storage. Only the resulting URL and metadata are ever stored in
 * PostgreSQL — never the image bytes.
 *
 *  - Supabase Storage when SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY are set
 *    (server-side only; the service-role key never reaches the browser).
 *  - Local disk (`.data/uploads`) for development and self-hosting.
 *  - On serverless hosts (Vercel) with no Supabase configured there is no
 *    durable disk, so uploads are refused instead of silently disappearing.
 */

export class StorageUnavailable extends Error {}

type SupabaseCfg = { url: string; key: string; bucket: string };

function supabase(): SupabaseCfg | null {
  const url = process.env.SUPABASE_URL?.trim().replace(/\/+$/, "");
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key) return null;
  return {
    url,
    key,
    bucket: process.env.SUPABASE_STORAGE_BUCKET?.trim() || "folio-media",
  };
}

export function storageDriver(): "supabase" | "local" | "none" {
  if (supabase()) return "supabase";
  if (process.env.VERCEL) return "none";
  return "local";
}

export const LOCAL_UPLOAD_ROOT = path.join(process.cwd(), ".data", "uploads");

/** Stores one WebP file and returns the URL to save in the database. */
export async function putImage(
  userId: string,
  name: string,
  body: Buffer,
  contentType = "image/webp"
): Promise<string> {
  const driver = storageDriver();
  if (driver === "none") throw new StorageUnavailable("storage-not-configured");

  if (driver === "supabase") {
    const cfg = supabase()!;
    const key = `${userId}/${name}`;
    const res = await fetch(
      `${cfg.url}/storage/v1/object/${cfg.bucket}/${key}`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${cfg.key}`,
          apikey: cfg.key,
          "Content-Type": contentType,
          "Cache-Control": "max-age=31536000",
          "x-upsert": "false",
        },
        body: new Uint8Array(body),
      }
    );
    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      console.error("[storage] supabase upload failed", res.status, detail.slice(0, 200));
      throw new StorageUnavailable(`supabase-${res.status}`);
    }
    // Requires the bucket to be PUBLIC (see DEPLOY.md).
    return `${cfg.url}/storage/v1/object/public/${cfg.bucket}/${key}`;
  }

  const dir = path.join(LOCAL_UPLOAD_ROOT, userId);
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, name), body);
  return `/uploads/${userId}/${name}`;
}
