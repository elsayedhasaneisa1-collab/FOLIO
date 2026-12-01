import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { pages, users } from "@/db/schema";
import { getSessionUser } from "@/lib/auth";
import { sanitizeDesign, loadPageForOwner, loadPageBySlug } from "@/lib/page-data";
import { demoDesign } from "@/lib/demo";
import { DEMO_PAGES, templateLayoutOf, TEMPLATE_PRESETS } from "@/lib/templates";
import PageRenderer from "@/components/page-renderer";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

/** Owner-only preview (or a built-in demo page from the inspiration gallery). */
export default async function PreviewPage({ params }: Params) {
  const { id } = await params;

  if (id.startsWith("demo-")) {
    const key = id.slice(5);
    const demo = DEMO_PAGES.find((d) => d.slug === key);
    if (!demo) notFound();
    const preset = TEMPLATE_PRESETS.find((t) => t.slug === demo.template);
    return (
      <PageRenderer
        design={demoDesign(demo.template, demo)}
        layout={templateLayoutOf(demo.template)}
        pageUrl={`/preview/${id}`}
        pageTitle={demo.name}
        preview
      >
        <div className="mx-auto w-full max-w-5xl px-6 pb-14">
          <div className="border border-rule p-6">
            <p className="label text-accent">معرض الإلهام</p>
            <p className="mt-3 text-[15px] leading-8 text-ink-2">
              هذه صفحة تجريبية من FOLIO ({preset?.nameAr ?? demo.template})،
              مصمَّمة للمعاينة فقط. ليست صفحة مستخدم حقيقي، ولا تُنشر صفحات
              المستخدمين تلقائيًا.
            </p>
            <a href="/signup" className="btn btn-primary mt-6">
              أنشئ صفحتك المشابهة
            </a>
          </div>
        </div>
      </PageRenderer>
    );
  }

  const me = await getSessionUser();
  if (!me) notFound();

  const data = await loadPageForOwner(id, me.id);
  if (!data) {
    // Admins may preview any page for review purposes (audited).
    if (me.role !== "admin") notFound();
    const rows = await db
      .select({ page: pages, owner: { id: users.id, name: users.name, username: users.username, avatarUrl: users.avatarUrl } })
      .from(pages)
      .innerJoin(users, eq(users.id, pages.userId))
      .where(eq(pages.id, id))
      .limit(1);
    const row = rows[0];
    if (!row) notFound();
    return (
      <PageRenderer
        design={sanitizeDesign(row.page.design)}
        layout={templateLayoutOf(row.page.templateSlug)}
        pageUrl={`/preview/${id}`}
        pageTitle={row.owner.name}
        preview
      />
    );
  }

  return (
    <PageRenderer
      design={data.design}
      layout={data.layout}
      pageUrl={`/preview/${id}`}
      pageTitle={data.owner.name}
      preview
    />
  );
}
