"use client";

import { useState, useTransition } from "react";
import {
  changePasswordAction,
  deleteAccountAction,
  exportAccountAction,
  setAvatarAction,
  updateAccountAction,
} from "@/lib/actions/account";
import { COUNTRY_CODES, GOVERNORATES } from "@/lib/constants";
import { Icon } from "@/components/icons";
import { compressImage } from "@/lib/image-client";

type AvatarItem = { id: string; label: string; group: string; url: string };

export function AccountPanel({
  user,
  avatarUrl,
}: {
  user: {
    name: string;
    username: string;
    phoneCountry: string | null;
    phone: string | null;
    governorate: string | null;
    marketingOptIn: boolean;
    createdAt: Date;
  };
  avatarUrl: string | null;
}) {
  const [toast, setToast] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, startTransition] = useTransition();
  const [avatar, setAvatar] = useState(avatarUrl ?? "");
  const [items, setItems] = useState<AvatarItem[]>([]);
  const [libOpen, setLibOpen] = useState(false);
  const [group, setGroup] = useState<"all" | "youth" | "fem">("all");
  const [exportData, setExportData] = useState<unknown>(null);

  const loadLibrary = async () => {
    if (items.length) return;
    try {
      const res = await fetch("/api/avatars");
      const d = await res.json();
      setItems(d.items ?? []);
    } catch {
      setItems([]);
    }
  };

  return (
    <div className="space-y-10">
      {toast && (
        <div
          role={toast.ok ? "status" : "alert"}
          className={`flex items-center justify-between gap-4 border px-5 py-3.5 text-[13px] ${
            toast.ok
              ? "border-accent bg-accent/8 text-ink"
              : "border-accent bg-accent text-accent-ink"
          }`}
        >
          <span>{toast.text}</span>
          <button onClick={() => setToast(null)} aria-label="إغلاق">
            <Icon name="x" size={15} />
          </button>
        </div>
      )}

      {/* ---------------------- profile ---------------------- */}
      <section className="border border-rule bg-surface">
        <div className="flex items-center gap-3 border-b border-rule px-6 py-4">
          <Icon name="user" size={18} className="text-accent" />
          <h2 className="text-[15px] font-bold">بيانات الحساب</h2>
        </div>

        <form
          className="grid grid-cols-1 gap-5 p-6 md:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            startTransition(async () => {
              const res = await updateAccountAction({
                name: String(fd.get("name") ?? ""),
                phoneCountry: String(fd.get("phoneCountry") ?? ""),
                phone: String(fd.get("phone") ?? ""),
                governorate: String(fd.get("governorate") ?? ""),
                marketingOptIn: fd.get("marketingOptIn") === "on",
              });
              setToast({ ok: !res.error, text: res.error ?? res.message ?? "" });
            });
          }}
        >
          <div>
            <label className="mb-2 block text-[12.5px] font-semibold">الاسم</label>
            <input name="name" defaultValue={user.name} className="field" maxLength={80} />
          </div>

          <div>
            <label className="mb-2 block text-[12.5px] font-semibold">
              اسم المستخدم
            </label>
            <input
              value={`@${user.username}`}
              disabled
              className="field opacity-60"
              dir="ltr"
            />
            <p className="mt-2 text-[11px] leading-6 text-ink-3">
              تغيير اسم المستخدم يغيّر رابط صفحتك. يُخزَّن الاسم بقيد فريد في
              قاعدة البيانات.
            </p>
          </div>

          <div>
            <label className="mb-2 block text-[12.5px] font-semibold">كود الدولة</label>
            <select
              name="phoneCountry"
              defaultValue={user.phoneCountry ?? "+20"}
              className="field"
            >
              {COUNTRY_CODES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.label} {c.code}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-2 block text-[12.5px] font-semibold">رقم الهاتف</label>
            <input
              name="phone"
              defaultValue={user.phone ?? ""}
              className="field"
              dir="ltr"
              style={{ textAlign: "left" }}
              inputMode="numeric"
            />
            <p className="mt-2 text-[11px] leading-6 text-ink-3">
              لا يظهر رقمك في صفحتك العامة، ولا يُستخدم لإثبات ملكية الحساب.
            </p>
          </div>

          <div>
            <label className="mb-2 block text-[12.5px] font-semibold">المحافظة</label>
            <select
              name="governorate"
              defaultValue={user.governorate ?? ""}
              className="field"
            >
              {GOVERNORATES.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>

          <label className="flex items-center gap-3 text-[12.5px] md:col-span-2">
            <input
              type="checkbox"
              name="marketingOptIn"
              defaultChecked={user.marketingOptIn}
              className="h-4 w-4 accent-[var(--accent)]"
            />
            أرغب في استقبال الإشعارات التسويقية (يمكن إيقافها في أي وقت)
          </label>

          <div className="md:col-span-2">
            <button className="btn btn-primary" disabled={busy}>
              <Icon name="save" size={16} />
              حفظ التغييرات
            </button>
          </div>
        </form>
      </section>

      {/* ----------------------- avatar ---------------------- */}
      <section className="border border-rule bg-surface">
        <div className="flex items-center gap-3 border-b border-rule px-6 py-4">
          <Icon name="image" size={18} className="text-accent" />
          <h2 className="text-[15px] font-bold">الصورة الشخصية</h2>
        </div>
        <div className="p-6">
          <div className="flex flex-wrap items-center gap-6">
            <AvatarPreview url={avatar} />
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => {
                  setLibOpen((v) => !v);
                  void loadLibrary();
                }}
              >
                <Icon name="image" size={16} />
                اختيار من المكتبة
              </button>

              <label className="btn btn-ghost cursor-pointer">
                <Icon name="upload" size={16} />
                رفع صورة
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    setToast({ ok: true, text: "جارٍ تجهيز الصورة…" });
                    try {
                      // Shrink on the phone first (square 512px WebP, ~50 KB).
                      const c = await compressImage(f, { maxSide: 512, square: true, quality: 0.85 });
                      const fd = new FormData();
                      fd.append("file", c.blob, "avatar.webp");
                      fd.append("kind", "avatar");
                      const res = await fetch("/api/upload", { method: "POST", body: fd });
                      const d = await res.json().catch(() => ({}));
                      if (!res.ok) {
                        setToast({ ok: false, text: d.error ?? "تعذّر رفع الصورة." });
                        return;
                      }
                      const saved = await setAvatarAction(d.url);
                      if (saved?.error) {
                        setToast({ ok: false, text: saved.error });
                        return;
                      }
                      setAvatar(d.url);
                      setToast({ ok: true, text: "تم تحديث الصورة." });
                    } catch {
                      setToast({ ok: false, text: "تعذّر قراءة الصورة. جرّب صورة أخرى (JPG أو PNG)." });
                    } finally {
                      e.target.value = "";
                    }
                  }}
                />
              </label>

              {avatar && (
                <button
                  type="button"
                  className="btn btn-ghost text-accent"
                  onClick={() =>
                    startTransition(async () => {
                      await setAvatarAction("");
                      setAvatar("");
                      setToast({ ok: true, text: "تمت إزالة الصورة." });
                    })
                  }
                >
                  <Icon name="trash" size={16} />
                  إزالة الصورة
                </button>
              )}
            </div>
          </div>

          {libOpen && (
            <div className="mt-6 border border-rule p-4">
              <div className="mb-4 flex gap-1">
                {(
                  [
                    ["all", "الكل"],
                    ["youth", "مجموعة أ"],
                    ["fem", "مجموعة ب"],
                  ] as const
                ).map(([k, l]) => (
                  <button
                    key={k}
                    onClick={() => setGroup(k)}
                    className={`px-3 py-1.5 text-[11.5px] font-semibold ${
                      group === k ? "tab-active" : "text-ink-3 hover:text-ink"
                    }`}
                  >
                    {l}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-5 gap-3 sm:grid-cols-10">
                {items
                  .filter((i) => group === "all" || i.group === group)
                  .map((it) => (
                    <button
                      key={it.id}
                      type="button"
                      title={it.label}
                      onClick={() =>
                        startTransition(async () => {
                          const saved = await setAvatarAction(it.url);
                          if (saved?.error) {
                            setToast({ ok: false, text: saved.error });
                            return;
                          }
                          setAvatar(it.url);
                          setToast({ ok: true, text: "تم اختيار الصورة." });
                        })
                      }
                      className="aspect-square overflow-hidden border transition-transform hover:scale-105"
                      style={{
                        borderColor: avatar === it.url ? "var(--accent)" : "var(--line)",
                      }}
                    >
                      <span
                        role="img"
                        aria-label={it.label}
                        className="block h-full w-full"
                        style={{
                          backgroundImage: `url(${it.url.split("?")[0]})`,
                          backgroundSize: "300% 300%",
                          backgroundPosition: avatarPosition(it.url),
                        }}
                      />
                    </button>
                  ))}
              </div>

              <p className="mt-4 text-[11px] leading-6 text-ink-3">
                مكتبة الصور مقسّمة إلى مجموعتين فقط لتسهيل الاختيار، ولا تعني
                المجموعة شيئًا عن هويتك. يمكنك رفع صورتك أو ترك الصورة فارغة.
              </p>
            </div>
          )}
        </div>
      </section>

      {/* ---------------------- password --------------------- */}
      <section className="border border-rule bg-surface">
        <div className="flex items-center gap-3 border-b border-rule px-6 py-4">
          <Icon name="lock" size={18} className="text-accent" />
          <h2 className="text-[15px] font-bold">كلمة السر</h2>
        </div>
        <form
          className="grid grid-cols-1 gap-5 p-6 md:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            startTransition(async () => {
              const res = await changePasswordAction({
                current: String(fd.get("current") ?? ""),
                next: String(fd.get("next") ?? ""),
              });
              setToast({ ok: !res.error, text: res.error ?? res.message ?? "" });
              if (!res.error) (e.target as HTMLFormElement).reset();
            });
          }}
        >
          <div>
            <label className="mb-2 block text-[12.5px] font-semibold">
              كلمة السر الحالية
            </label>
            <input
              name="current"
              type="password"
              className="field"
              style={{ direction: "ltr", textAlign: "left" }}
              autoComplete="current-password"
              required
            />
          </div>
          <div>
            <label className="mb-2 block text-[12.5px] font-semibold">
              كلمة السر الجديدة (٨ أحرف على الأقل)
            </label>
            <input
              name="next"
              type="password"
              minLength={8}
              className="field"
              style={{ direction: "ltr", textAlign: "left" }}
              autoComplete="new-password"
              required
            />
          </div>
          <div className="md:col-span-2">
            <button className="btn btn-primary" disabled={busy}>
              تغيير كلمة السر
            </button>
            <p className="mt-3 text-[11px] leading-6 text-ink-3">
              عند التغيير تُلغى جميع الجلسات المفتوحة، وستحتاج إلى تسجيل الدخول
              من جديد.
            </p>
          </div>
        </form>
      </section>

      {/* ------------------ export & delete ------------------ */}
      <section className="border border-rule bg-surface">
        <div className="flex items-center gap-3 border-b border-rule px-6 py-4">
          <Icon name="download" size={18} className="text-accent" />
          <h2 className="text-[15px] font-bold">التصدير وحذف الحساب</h2>
        </div>

        <div className="grid grid-cols-1 gap-px bg-rule md:grid-cols-2">
          <div className="bg-surface p-6">
            <h3 className="text-[14px] font-bold">تصدير بياناتي</h3>
            <p className="mt-2 text-[12.5px] leading-7 text-ink-2">
              يشمل التصدير محتوى صفحتك وروابطك ورسائلك وروابط ملفاتك. لا يشمل
              كلمة السر، ولا بيانات الزوّار، ولا سجلات الأمان الداخلية.
            </p>
            <button
              className="btn btn-ghost mt-4"
              disabled={busy}
              onClick={() =>
                startTransition(async () => {
                  const res = await exportAccountAction();
                  if (res.error) {
                    setToast({ ok: false, text: res.error });
                    return;
                  }
                  setExportData(res.data);
                  const blob = new Blob([JSON.stringify(res.data, null, 2)], {
                    type: "application/json",
                  });
                  const a = document.createElement("a");
                  a.href = URL.createObjectURL(blob);
                  a.download = `folio-export-${user.username}.json`;
                  a.click();
                  URL.revokeObjectURL(a.href);
                })
              }
            >
              <Icon name="download" size={16} />
              تنزيل نسخة JSON
            </button>
            {exportData !== null && (
              <p className="mt-3 text-[11px] text-ink-3">
                تم تجهيز النسخة وتنزيلها.
              </p>
            )}
          </div>

          <div className="bg-surface p-6">
            <h3 className="text-[14px] font-bold text-accent">حذف الحساب</h3>
            <p className="mt-2 text-[12.5px] leading-7 text-ink-2">
              يُحذف حسابك وصفحاتك ورسائلك وملفاتك بعد فترة سماح قصيرة. تبقى سجلات
              الفوترة فقط لمدة يفرضها القانون، دون بيانات تواصل.
            </p>
            <button
              className="btn btn-ghost mt-4 text-accent"
              disabled={busy}
              onClick={() => {
                if (
                  !confirm(
                    "هل أنت متأكد من حذف الحساب؟ هذا الإجراء لا يمكن التراجع عنه."
                  )
                )
                  return;
                startTransition(async () => {
                  const res = await deleteAccountAction();
                  setToast({ ok: !res.error, text: res.error ?? "تم حذف الحساب." });
                });
              }}
            >
              <Icon name="trash" size={16} />
              حذف الحساب نهائيًا
            </button>
          </div>
        </div>
      </section>

      <p className="text-[11px] leading-7 text-ink-3">
        عضويتك منذ {new Date(user.createdAt).toLocaleDateString("ar-EG")}.
      </p>
    </div>
  );
}

function avatarPosition(url: string) {
  const m = url.match(/tile=(\d+)$/);
  const t = m ? Number(m[1]) : 0;
  return `${(t % 3) * 50}% ${Math.floor(t / 3) * 50}%`;
}

function AvatarPreview({ url }: { url: string }) {
  if (!url) {
    return (
      <div
        className="flex h-20 w-20 items-center justify-center border border-dashed border-rule text-ink-3"
        aria-label="لا توجد صورة"
      >
        <Icon name="user" size={26} />
      </div>
    );
  }
  return (
    <div
      role="img"
      aria-label="الصورة الشخصية الحالية"
      className="h-20 w-20 border border-rule"
      style={{
        backgroundImage: `url(${url.split("?")[0]})`,
        backgroundSize: url.includes("tile=") ? "300% 300%" : "cover",
        backgroundPosition: url.includes("tile=") ? avatarPosition(url) : "center",
      }}
    />
  );
}
