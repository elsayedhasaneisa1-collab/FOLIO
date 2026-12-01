import type { Metadata } from "next";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { loadPageBySlug, normalizeUsername } from "@/lib/page-data";
import { getSessionUser } from "@/lib/auth";
import { getSiteUrl } from "@/lib/site";
import PageRenderer from "@/components/page-renderer";
import { MessageForm, PageShare, ReportButton } from "@/components/page-share";
import { getMaintenance } from "@/lib/ops";
import { Icon } from "@/components/icons";
import { canIndexUserPage } from "@/lib/indexing";
import PlatformAdSlot from "@/components/platform-ad";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ username: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { username } = await params;
  const data = await loadPageBySlug(normalizeUsername(username));
  if (!data || data.page.visibility !== "published") {
    return { title: "صفحة غير متاحة" };
  }
  const name = data.design.profile.name || data.owner.name;
  const desc =
    data.design.profile.tagline ||
    data.design.profile.bio.slice(0, 150) ||
    `الصفحة الشخصية لـ ${name} على FOLIO.`;
  const siteUrl = await getSiteUrl();
  const indexAllowed = await canIndexUserPage(data.owner.id);
  const image = `${siteUrl}/api/og/${encodeURIComponent(data.owner.username)}`;
  return {
    title: `${name} — ${data.design.profile.tagline || "صفحة شخصية"}`,
    description: desc,
    alternates: { canonical: `${siteUrl}/@${data.owner.username}` },
    openGraph: {
      type: "profile",
      siteName: "FOLIO",
      title: name,
      description: desc,
      images: [{ url: image, width: 1200, height: 630 }],
    },
    twitter: { card: "summary_large_image", title: name, description: desc, images: [image] },
    robots: { index: indexAllowed && data.page.visibility === "published", follow: true },
  };
}

export default async function PublicPage({ params }: Params) {
  const { username } = await params;
  const slug = normalizeUsername(username);
  if (!slug) notFound();

  const data = await loadPageBySlug(slug);
  if (!data) notFound();

  const { page, design, layout } = data;
  const me = await getSessionUser();
  const isOwner = me?.id === page.userId;

  /* ---- platform / moderation states ---- */
  const maint = await getMaintenance();
  if (maint.enabled && !isOwner && me?.role !== "admin") {
    return (
      <StateScreen tone="brass" icon="clock" title="المنصة تحت الصيانة" body={maint.message} />
    );
  }
  if (page.suspendedAt) {
    return (
      <StateScreen
        icon="lock"
        title="تم إيقاف هذه الصفحة"
        body={
          isOwner
            ? `تم إيقاف صفحتك من الإدارة. السبب: ${page.suspendedReason ?? "مخالفة شروط الاستخدام"}. تواصل معنا لمراجعة القرار.`
            : "هذه الصفحة غير متاحة حاليًا."
        }
      />
    );
  }

  /* ---- non-public states ---- */
  if (page.visibility === "maintenance") {
    return (
      <StateScreen
        tone="brass"
        icon="clock"
        title="الصفحة قيد الصيانة"
        body="صاحب الصفحة أوقفها مؤقتًا لإجراء بعض التعديلات. عُد قريبًا."
      />
    );
  }
  if (page.visibility === "private") {
    return (
      <StateScreen
        icon="lock"
        title="هذه صفحة خاصة"
        body="هذه الصفحة غير متاحة للزوّار. إذا كنت صاحبها، سجّل الدخول للمعاينة."
      />
    );
  }
  if (page.visibility === "draft" && !isOwner) {
    return (
      <StateScreen
        icon="eye-off"
        title="الصفحة غير منشورة"
        body="لم ينشر صاحب الصفحة هذه الصفحة بعد."
      />
    );
  }

  const siteUrl = await getSiteUrl();
  const url = `${siteUrl}/@${slug}`;
  const qrDataUrl = await QRCode.toDataURL(url, {
    margin: 1,
    width: 336,
    color: { dark: "#161311", light: "#ffffff" },
  }).catch(() => null);

  return (
    <>
      {/* owner-only floating control */}
      {isOwner && (
        <div className="fixed bottom-5 start-5 z-50 flex flex-wrap gap-2">
          <a href="/studio" className="btn btn-primary shadow-lg">
            <Icon name="layers" size={16} />
            فتح المحرر
          </a>
          <a href="/dashboard" className="btn btn-ghost bg-surface shadow-lg">
            لوحة التحكم
          </a>
        </div>
      )}

      <PlatformAdSlot placement="profile_top" />
      <PageRenderer
        design={design}
        layout={layout}
        pageUrl={url}
        pageTitle={data.owner.name}
        pageId={page.id}
        guard={page.rightClickGuard}
        watermark={page.watermark}
      >
        <div className="mx-auto w-full max-w-5xl px-6 pb-16">
          <hr className="rule mb-12" />

          <div className="grid grid-cols-1 gap-12 md:grid-cols-[7fr_5fr]">
            {/* message box */}
            {page.messagesEnabled && (
              <section id="message" className="scroll-mt-24">
                <div className="flex items-center gap-3">
                  <span className="h-px w-8" style={{ background: design.theme.accent }} />
                  <span className="label" style={{ color: design.theme.accent }}>
                    راسلني
                  </span>
                </div>
                <h2 className="display mt-4 text-[1.9rem] font-bold leading-tight">
                  أرسل رسالة إلى {design.profile.name || data.owner.name}
                </h2>
                <p className="mt-3 text-[15px] leading-8 opacity-75">
                  الرسائل لا تُنشر تلقائيًا. يقرأها صاحب الصفحة وحده، ويُنشر منها ما
                  يختاره فقط.
                </p>
                <div className="mt-7">
                  <MessageForm
                    slug={slug}
                    allowAnonymous={page.anonymousMessages}
                  />
                </div>
              </section>
            )}

            {/* share */}
            <section id="share" className="scroll-mt-24">
              <div className="flex items-center gap-3">
                <span className="h-px w-8" style={{ background: design.theme.accent }} />
                <span className="label" style={{ color: design.theme.accent }}>
                  شارك الصفحة
                </span>
              </div>
              <h2 className="display mt-4 text-[1.9rem] font-bold leading-tight">
                @<span dir="ltr">{slug}</span>
              </h2>
              <p className="mt-3 text-[15px] leading-8 opacity-75">
                انسخ الرابط أو شاركه على واتساب، أو امسح كود QR للانتقال السريع.
              </p>
              <div className="mt-7">
                <PageShare url={url} qrDataUrl={qrDataUrl} title={design.profile.name || slug} />
              </div>

              <p className="mt-8 text-[11.5px] leading-6 opacity-55">
                زر منع النقر بزر الماوس الأيمن حاجز بسيط ضد النسخ السهل فقط، ولا
                يمنع تنزيل الصور أو لقطات الشاشة.
              </p>

              {!isOwner && page.visibility === "published" && <ReportButton slug={slug} />}
            </section>
          </div>
        </div>
      </PageRenderer>
      <PlatformAdSlot placement="profile_bottom" />
    </>
  );
}

function StateScreen({
  title,
  body,
  icon,
  tone = "accent",
}: {
  title: string;
  body: string;
  icon: "lock" | "eye-off" | "clock";
  tone?: "accent" | "brass";
}) {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-surface px-6 py-20">
      <div className="w-full max-w-lg">
        <div className="flex items-center gap-3">
          <span
            className="h-px w-10"
            style={{ background: tone === "brass" ? "var(--brass)" : "var(--accent)" }}
          />
          <span
            className="label"
            style={{ color: tone === "brass" ? "var(--brass)" : "var(--accent)" }}
          >
            FOLIO
          </span>
        </div>
        <div
          className="mt-6 flex h-14 w-14 items-center justify-center border"
          style={{
            borderColor: tone === "brass" ? "var(--brass)" : "var(--accent)",
            color: tone === "brass" ? "var(--brass)" : "var(--accent)",
          }}
        >
          <Icon name={icon} size={24} />
        </div>
        <h1 className="display mt-7 text-[2.2rem] font-bold leading-tight">{title}</h1>
        <p className="mt-4 text-[16px] leading-9 text-ink-2">{body}</p>
        <a href="/" className="btn btn-primary mt-8">
          العودة إلى FOLIO
        </a>
      </div>
    </main>
  );
}
