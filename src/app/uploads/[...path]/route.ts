import { readFile } from "node:fs/promises";
import path from "node:path";
import { LOCAL_UPLOAD_ROOT } from "@/lib/storage";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const MIME_BY_EXT: Record<string, string> = {
  webp: "image/webp",
  jpg: "image/jpeg",
  png: "image/png",
  gif: "image/gif",
  avif: "image/avif",
};

/**
 * Serves files written by the LOCAL storage driver. (Next.js only serves
 * `public/` files that existed at build time, so runtime uploads need a
 * route.) With Supabase Storage configured this route is never used.
 *
 * Path shape is strictly `<user-uuid>/<24-hex>.webp` — anything else is a
 * 404, which also rules out path traversal.
 */
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ path: string[] }> }
) {
  const { path: parts } = await params;
  if (
    parts.length !== 2 ||
    !/^[0-9a-f-]{36}$/i.test(parts[0]) ||
    !/^[0-9a-f]{24}\.(?:webp|jpg|png|gif|avif)$/.test(parts[1])
  ) {
    return new Response("Not found", { status: 404 });
  }

  try {
    const file = await readFile(path.join(LOCAL_UPLOAD_ROOT, parts[0], parts[1]));
    return new Response(new Uint8Array(file), {
      headers: {
        "Content-Type": MIME_BY_EXT[parts[1].split(".")[1]] ?? "application/octet-stream",
        // Names are random and never reused, so the file is immutable.
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
