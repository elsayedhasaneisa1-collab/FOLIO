import { NextResponse } from "next/server";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { avatarLibrary } from "@/db/schema";
import { AVATAR_GROUPS, BUILTIN_AVATARS } from "@/lib/avatars";

export const dynamic = "force-dynamic";

/** Public, read-only list of the bundled avatar artwork library. */
export async function GET() {
  const rows = await db
    .select({
      id: avatarLibrary.id,
      label: avatarLibrary.label,
      group: avatarLibrary.group,
      url: avatarLibrary.url,
    })
    .from(avatarLibrary)
    .where(eq(avatarLibrary.active, true))
    .orderBy(asc(avatarLibrary.sortOrder))
    .limit(60);

  const items = [
    ...BUILTIN_AVATARS,
    ...rows.map((row) => ({ ...row, source: "custom" as const })),
  ];

  return NextResponse.json(
    { items, groups: AVATAR_GROUPS },
    { headers: { "Cache-Control": "public, max-age=300" } }
  );
}
