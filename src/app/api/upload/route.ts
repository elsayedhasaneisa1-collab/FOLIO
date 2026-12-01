import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { db } from "@/db";
import { assets, users } from "@/db/schema";
import { eq, sql } from "drizzle-orm";
import { requireUser } from "@/lib/auth";
import { rateLimit, tooMany } from "@/lib/ratelimit";
import { DEFAULT_SETTINGS, getSetting, writeAudit } from "@/lib/ops";
import { putImage, StorageUnavailable } from "@/lib/storage";

export const dynamic = "force-dynamic";

/** Detects the real image type from the file header. SVG is never accepted. */
function sniffImage(b: Buffer): { ext: string; mime: string } | null {
  if (b.length < 12) return null;
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { ext: "jpg", mime: "image/jpeg" };
  if (b[0] === 0x89 && b.toString("ascii", 1, 4) === "PNG") return { ext: "png", mime: "image/png" };
  if (b.toString("ascii", 0, 4) === "GIF8") return { ext: "gif", mime: "image/gif" };
  if (b.toString("ascii", 0, 4) === "RIFF" && b.toString("ascii", 8, 12) === "WEBP")
    return { ext: "webp", mime: "image/webp" };
  if (b.toString("ascii", 4, 8) === "ftyp" && b.toString("ascii", 8, 12) === "avif")
    return { ext: "avif", mime: "image/avif" };
  return null;
}

/**
 * Image upload. Files go to the Supabase Storage bucket `folio-media`
 * (server-side, service-role key) and only the public URL + metadata are
 * stored in PostgreSQL — never the image bytes.
 */
export async function POST(req: Request) {
  const user = await requireUser();
  const ip = (req.headers.get("x-forwarded-for") ?? "0.0.0.0").split(",")[0].trim();

  const verdict = await rateLimit("upload", `${user.id}|${ip}`);
  if (!verdict.ok) return tooMany(verdict.retryAfter);

  const cfg = await getSetting("upload", DEFAULT_SETTINGS.upload);

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ error: "طلب غير صالح." }, { status: 400 });
  }

  const file = form.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "لم يتم إرفاق ملف." }, { status: 400 });
  }

  const mime = file.type;
  const allowed: readonly string[] = cfg.allowedMime ?? [];
  if (!allowed.includes(mime)) {
    return NextResponse.json(
      {
        error: "نوع الملف غير مدعوم. المسموح: JPG وPNG وWebP وGIF وAVIF.",
      },
      { status: 422 }
    );
  }
  if (file.size > (cfg.maxBytes ?? 2_500_000)) {
    return NextResponse.json(
      {
        error: `حجم الملف كبير. الحد الأقصى ${Math.round(
          (cfg.maxBytes ?? 2_500_000) / 1_000_000
        )} ميجابايت.`,
      },
      { status: 422 }
    );
  }

  // Plan storage quota (DB-driven, never hardcoded in the UI).
  const { plans, subscriptions } = await import("@/db/schema");
  const sub = await db
    .select({ limits: plans.limits })
    .from(subscriptions)
    .innerJoin(plans, eq(plans.id, subscriptions.planId))
    .where(eq(subscriptions.userId, user.id))
    .limit(1);
  const quotaMb =
    Number((sub[0]?.limits as Record<string, number>)?.storageMb ?? 200) || 200;

  const usedRows = await db.execute<{ n: string }>(
    sql`SELECT coalesce(sum(bytes),0)::text AS n FROM assets
        WHERE user_id = ${user.id} AND deleted_at IS NULL`
  );
  const used = Number(usedRows.rows?.[0]?.n ?? 0);
  if (used + file.size > quotaMb * 1024 * 1024) {
    return NextResponse.json(
      { error: "تجاوزت مساحة التخزين المسموحة في باقتك." },
      { status: 422 }
    );
  }

  const buffer = Buffer.from(await file.arrayBuffer());

  // Signature sniffing — the declared MIME is never trusted. The real type
  // decides the extension and the Content-Type stored in Supabase.
  const kind = sniffImage(buffer);
  if (!kind) {
    return NextResponse.json(
      { error: "محتوى الملف لا يبدو صورة صالحة. استخدم JPG أو PNG أو WebP." },
      { status: 422 }
    );
  }

  const name = `${crypto.randomBytes(12).toString("hex")}.${kind.ext}`;
  let url: string;
  try {
    // Supabase Storage bucket "folio-media" (or local disk in development).
    url = await putImage(user.id, name, buffer, kind.mime);
  } catch (err) {
    if (err instanceof StorageUnavailable) {
      const notConfigured = err.message === "storage-not-configured";
      return NextResponse.json(
        {
          error: notConfigured
            ? "رفع الصور غير مفعّل على الموقع حاليًا. تواصل مع الدعم."
            : "تعذّر حفظ الصورة الآن. حاول مرة أخرى بعد قليل.",
        },
        { status: 503 }
      );
    }
    console.error("[upload] unexpected", err);
    return NextResponse.json({ error: "تعذّر رفع الصورة." }, { status: 500 });
  }

  await db.insert(assets).values({
    userId: user.id,
    url,
    mime: kind.mime,
    bytes: buffer.length,
    scope: "public",
  });

  await db
    .update(users)
    .set({ storageUsedBytes: sql`${users.storageUsedBytes} + ${buffer.length}` })
    .where(eq(users.id, user.id));

  await writeAudit({
    actorId: user.id,
    actorLabel: user.username,
    action: "asset.upload",
    targetType: "asset",
    targetId: name,
    meta: { bytes: buffer.length, mime: kind.mime },
  });

  return NextResponse.json({ ok: true, url, bytes: buffer.length });
}
