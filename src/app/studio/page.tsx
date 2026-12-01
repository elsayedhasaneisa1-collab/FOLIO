import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { pages } from "@/db/schema";
import { getSessionUser } from "@/lib/auth";
import { emptyDesign } from "@/lib/design";

export const dynamic = "force-dynamic";

/** `/studio` sends you straight to your page's editor, creating it if needed. */
export default async function StudioIndex() {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const rows = await db
    .select({ id: pages.id })
    .from(pages)
    .where(eq(pages.userId, user.id))
    .limit(1);

  if (rows[0]) redirect(`/studio/${rows[0].id}`);

  const inserted = await db
    .insert(pages)
    .values({
      userId: user.id,
      slug: user.username,
      title: `صفحة ${user.name}`,
      templateSlug: "minimal",
      design: emptyDesign() as never,
    })
    .returning({ id: pages.id });

  redirect(`/studio/${inserted[0].id}`);
}
