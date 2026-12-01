import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getSiteUrl } from "@/lib/site";
import { guideAsHtml, guideAsMarkdown } from "@/lib/guide-content";

export const dynamic = "force-dynamic";

/** Downloadable user guide. Signed-in regular users only. */
export async function GET(req: Request) {
  const user = await getSessionUser();
  if (!user) return new NextResponse("Unauthorized", { status: 401 });
  if (user.role !== "user") return new NextResponse("Forbidden", { status: 403 });

  const format = new URL(req.url).searchParams.get("format");
  const isMd = format === "md";
  const body = isMd ? guideAsMarkdown() : guideAsHtml(await getSiteUrl());

  return new NextResponse(body, {
    headers: {
      "Content-Type": isMd
        ? "text/markdown; charset=utf-8"
        : "text/html; charset=utf-8",
      "Content-Disposition": `attachment; filename="folio-guide.${isMd ? "md" : "html"}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
