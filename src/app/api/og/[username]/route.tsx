import { ImageResponse } from "next/og";
import { loadPageBySlug, normalizeUsername } from "@/lib/page-data";

export const runtime = "nodejs";
export const revalidate = 300;

export async function GET(request: Request, { params }: { params: Promise<{ username: string }> }) {
  const { username } = await params;
  const data = await loadPageBySlug(normalizeUsername(username));
  if (!data || data.page.visibility !== "published") {
    return new Response("Not found", { status: 404 });
  }

  const name = data.design.profile.name || data.owner.name;
  const handle = `@${data.owner.username}`;
  const tagline = data.design.profile.tagline || data.design.profile.bio || "صفحتي الشخصية على FOLIO";
  const accent = data.design.theme.accent || "#d2452b";
  const rawAvatar = data.design.profile.avatarUrl || data.owner.avatarUrl;
  const avatar = rawAvatar ? new URL(rawAvatar, request.url).toString() : null;

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 64, background: "#11110f", color: "#f7f4ef", fontFamily: "sans-serif", position: "relative" }}>
        <div style={{ position: "absolute", right: -80, top: -160, width: 520, height: 520, borderRadius: 260, background: accent, opacity: 0.18 }} />
        <div style={{ display: "flex", alignItems: "center", gap: 16, fontSize: 28, fontWeight: 700, letterSpacing: 3 }}><div style={{ width: 14, height: 14, borderRadius: 7, background: accent }} />FOLIO</div>
        <div style={{ display: "flex", alignItems: "center", gap: 36 }}>
          {avatar ? <img src={avatar} width="180" height="180" style={{ borderRadius: 90, objectFit: "cover", border: `5px solid ${accent}` }} /> : <div style={{ width: 180, height: 180, borderRadius: 90, background: accent, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 76, color: "#11110f", fontWeight: 700 }}>{name.slice(0, 1)}</div>}
          <div style={{ display: "flex", flexDirection: "column", gap: 14, maxWidth: 800 }}>
            <div style={{ fontSize: 62, fontWeight: 700, lineHeight: 1.15 }}>{name}</div>
            <div style={{ fontSize: 30, color: accent }}>{handle}</div>
            <div style={{ fontSize: 26, color: "#d0ccc4", lineHeight: 1.35 }}>{tagline.slice(0, 100)}</div>
          </div>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 22, color: "#aaa69e" }}><span>مساحتي الرقمية، بطريقتي.</span><span>folio</span></div>
      </div>
    ),
    { width: 1200, height: 630, headers: { "Cache-Control": "public, max-age=300, s-maxage=300, stale-while-revalidate=86400" } }
  );
}
