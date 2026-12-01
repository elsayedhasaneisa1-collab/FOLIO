"use client";

import { useState, useTransition } from "react";
import {
  createQuestionAction,
  deleteAllMessagesAction,
  moderateAnswerAction,
  moderateMessageAction,
  markNotificationsAction,
  toggleQuestionAction,
} from "@/lib/actions/account";
import { updatePageSettingsAction } from "@/lib/actions/studio";
import { Icon } from "@/components/icons";
import { ToggleSwitch } from "./misc";

type MessageRow = {
  id: string;
  body: string;
  senderName: string | null;
  isAnonymous: boolean;
  status: string;
  createdAt: string;
};

type QuestionRow = {
  id: string;
  slug: string;
  question: string;
  enabled: boolean;
  answers: {
    id: string;
    answer: string;
    senderName: string | null;
    status: string;
    createdAt: string;
  }[];
};

type NotifRow = {
  id: string;
  category: string;
  title: string;
  body: string | null;
  href: string | null;
  readAt: string | null;
  createdAt: string;
};

const STATUS_LABEL: Record<string, string> = {
  new: "جديدة",
  published: "منشورة",
  private: "خاصة",
  reported: "مبلَّغ عنها",
  deleted: "محذوفة",
};

export function Inbox({
  messages,
  questions,
  notifs,
  pageId,
  settings,
}: {
  messages: MessageRow[];
  questions: QuestionRow[];
  notifs: NotifRow[];
  pageId: string;
  settings: {
    messagesEnabled: boolean;
    anonymousMessages: boolean;
  };
}) {
  const [tab, setTab] = useState<"messages" | "questions" | "notifications">(
    "messages"
  );
  const [selected, setSelected] = useState<string[]>([]);
  const [rows, setRows] = useState(messages);
  const [filter, setFilter] = useState<
    "all" | "new" | "published" | "private" | "deleted"
  >("all");
  const [busy, startTransition] = useTransition();
  const [toast, setToast] = useState<string | null>(null);
  const [question, setQuestion] = useState("");

  const filtered =
    filter === "all" ? rows : rows.filter((r) => r.status === filter);

  const act = (ids: string[], action: "publish" | "private" | "delete" | "restore") => {
    startTransition(async () => {
      const res = await moderateMessageAction(ids, action);
      setToast(res.error ?? res.message ?? "");
      if (!res.error) {
        setRows((prev) =>
          prev.map((r) =>
            ids.includes(r.id)
              ? {
                  ...r,
                  status:
                    action === "publish"
                      ? "published"
                      : action === "private"
                        ? "private"
                        : action === "delete"
                          ? "deleted"
                          : "new",
                }
              : r
          )
        );
        setSelected([]);
      }
    });
  };

  return (
    <div>
      {toast && (
        <div
          role="status"
          className="mb-6 flex items-center justify-between gap-4 border border-rule bg-surface-2 px-5 py-3 text-[13px]"
        >
          <span>{toast}</span>
          <button onClick={() => setToast(null)} aria-label="إغلاق">
            <Icon name="x" size={15} />
          </button>
        </div>
      )}

      {/* tabs */}
      <div className="flex flex-wrap gap-1 border-b border-rule">
        {(
          [
            ["messages", `الرسائل (${rows.filter((r) => r.status === "new").length})`],
            ["questions", `الأسئلة (${questions.length})`],
            ["notifications", "الإشعارات"],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            onClick={() => setTab(k)}
            className={`px-5 py-3 text-[13.5px] font-semibold transition-colors ${
              tab === k
                ? "border-b-2 border-accent text-ink"
                : "text-ink-3 hover:text-ink"
            }`}
            aria-pressed={tab === k}
          >
            {label}
          </button>
        ))}
      </div>

      {/* ------------------------- messages ------------------------ */}
      {tab === "messages" && (
        <div className="mt-8 space-y-6">
          <div className="flex flex-wrap items-center gap-3">
            <select
              className="field !w-auto !py-2 text-[12.5px]"
              value={filter}
              onChange={(e) => setFilter(e.target.value as never)}
              aria-label="تصفية الرسائل"
            >
              <option value="all">كل الرسائل</option>
              <option value="new">جديدة</option>
              <option value="published">منشورة</option>
              <option value="private">خاصة</option>
              <option value="deleted">محذوفة</option>
            </select>

            <div className="flex flex-wrap gap-2">
              <button
                className="btn btn-ghost !py-2 text-[12.5px]"
                disabled={!selected.length || busy}
                onClick={() => act(selected, "publish")}
              >
                <Icon name="check" size={14} />
                نشر المحدَّد ({selected.length})
              </button>
              <button
                className="btn btn-ghost !py-2 text-[12.5px]"
                disabled={!selected.length || busy}
                onClick={() => act(selected, "private")}
              >
                <Icon name="lock" size={14} />
                إبقاء خاصًا
              </button>
              <button
                className="btn btn-ghost !py-2 text-[12.5px]"
                disabled={!selected.length || busy}
                onClick={() => act(selected, "delete")}
              >
                <Icon name="trash" size={14} />
                حذف المحدَّد
              </button>
            </div>

            <button
              className="btn btn-ghost ms-auto !py-2 text-[12.5px] text-accent"
              disabled={busy}
              onClick={() => {
                if (confirm("هل تريد حذف كل الرسائل نهائيًا؟")) {
                  startTransition(async () => {
                    const res = await deleteAllMessagesAction(pageId);
                    setToast(res.error ?? res.message ?? "");
                    if (!res.error) setRows((p) => p.map((r) => ({ ...r, status: "deleted" })));
                  });
                }
              }}
            >
              حذف كل الرسائل
            </button>
          </div>

          {filtered.length === 0 ? (
            <div className="border border-dashed border-rule p-12 text-center">
              <Icon name="mail" size={28} className="mx-auto text-ink-3" />
              <p className="mt-4 text-[14px] text-ink-3">
                لا توجد رسائل في هذا التصنيف.
              </p>
            </div>
          ) : (
            <ul className="space-y-3">
              {filtered.map((m) => (
                <li
                  key={m.id}
                  className={`border bg-surface p-5 ${
                    selected.includes(m.id) ? "border-accent" : "border-rule"
                  }`}
                >
                  <div className="flex flex-wrap items-start gap-3">
                    <input
                      type="checkbox"
                      checked={selected.includes(m.id)}
                      onChange={(e) =>
                        setSelected((prev) =>
                          e.target.checked
                            ? [...prev, m.id]
                            : prev.filter((x) => x !== m.id)
                        )
                      }
                      className="mt-1.5 h-4 w-4 accent-[var(--accent)]"
                      aria-label="تحديد الرسالة"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-[11.5px] text-ink-3">
                        {m.isAnonymous ? "رسالة مجهولة" : m.senderName ?? "زائر"} ·{" "}
                        {new Date(m.createdAt).toLocaleString("ar-EG")}
                      </p>
                      <p className="mt-2 text-[14px] leading-8">{m.body}</p>
                    </div>
                    <span
                      className="shrink-0 border px-2.5 py-1 text-[11px] font-semibold"
                      style={{
                        color:
                          m.status === "published"
                            ? "var(--accent)"
                            : m.status === "new"
                              ? "var(--brass)"
                              : "var(--ink-3)",
                        borderColor: "var(--line)",
                      }}
                    >
                      {STATUS_LABEL[m.status] ?? m.status}
                    </span>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-2">
                    <button
                      className="btn btn-ghost !px-3 !py-1.5 text-[11.5px]"
                      disabled={busy}
                      onClick={() => act([m.id], "publish")}
                    >
                      نشر في الصفحة
                    </button>
                    <button
                      className="btn btn-ghost !px-3 !py-1.5 text-[11.5px]"
                      disabled={busy}
                      onClick={() => act([m.id], "private")}
                    >
                      إبقاء خاصة
                    </button>
                    <button
                      className="btn btn-ghost !px-3 !py-1.5 text-[11.5px] text-accent"
                      disabled={busy}
                      onClick={() => act([m.id], "delete")}
                    >
                      حذف
                    </button>
                    <button
                      className="btn btn-ghost !px-3 !py-1.5 text-[11.5px]"
                      disabled={busy}
                      onClick={() => act([m.id], "restore")}
                    >
                      استرجاع
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}

          {/* message settings */}
          <div className="border border-rule bg-surface p-6">
            <h3 className="text-[15px] font-bold">إعدادات الرسائل</h3>
            <div className="mt-2 divide-y divide-rule">
              <ToggleSwitch
                name="messagesEnabled"
                defaultChecked={settings.messagesEnabled}
                label="استقبال الرسائل"
                hint="عند الإيقاف يختفي نموذج الرسائل من صفحتك العامة."
              />
              <ToggleSwitch
                name="anonymousMessages"
                defaultChecked={settings.anonymousMessages}
                label="السماح بالرسائل المجهولة"
                hint="عند الإيقاف، يُطلب من الزائر كتابة اسمه."
              />
            </div>
            <button
              className="btn btn-primary mt-4"
              disabled={busy}
              onClick={() => {
                const form = document.getElementById("msg-settings") as HTMLFormElement | null;
                const fd = new FormData(form ?? undefined);
                startTransition(async () => {
                  const res = await updatePageSettingsAction({
                    pageId,
                    messagesEnabled: fd.get("messagesEnabled") === "on",
                    anonymousMessages: fd.get("anonymousMessages") === "on",
                  });
                  setToast(res.error ?? "تم حفظ الإعدادات.");
                });
              }}
            >
              حفظ الإعدادات
            </button>
            <form id="msg-settings" className="hidden">
              <input type="checkbox" name="messagesEnabled" defaultChecked={settings.messagesEnabled} />
              <input type="checkbox" name="anonymousMessages" defaultChecked={settings.anonymousMessages} />
            </form>
          </div>
        </div>
      )}

      {/* ------------------------- questions ----------------------- */}
      {tab === "questions" && (
        <div className="mt-8 space-y-6">
          <div className="border border-rule bg-surface p-6">
            <h3 className="text-[15px] font-bold">سؤال مخصص جديد</h3>
            <p className="mt-2 text-[12.5px] leading-7 text-ink-2">
              لكل سؤال رابط خاص به. يرسل الزائر إجابته من الرابط، وتظهر الإجابة
              هنا لتقرر نشرها أو حذفها.
            </p>
            <div className="mt-4 flex gap-2">
              <input
                className="field"
                placeholder="مثال: ما هي أفضل نصيحة تودّ إيصالها؟"
                value={question}
                onChange={(e) => setQuestion(e.target.value.slice(0, 220))}
              />
              <button
                className="btn btn-primary shrink-0"
                disabled={busy || question.trim().length < 5}
                onClick={() =>
                  startTransition(async () => {
                    const res = await createQuestionAction({ pageId, question });
                    setToast(res.error ?? "تم إنشاء السؤال.");
                    if (!res.error) setQuestion("");
                  })
                }
              >
                <Icon name="plus" size={16} />
                إنشاء
              </button>
            </div>
          </div>

          {questions.length === 0 ? (
            <div className="border border-dashed border-rule p-12 text-center">
              <Icon name="info" size={26} className="mx-auto text-ink-3" />
              <p className="mt-4 text-[13.5px] text-ink-3">
                لا توجد أسئلة بعد. أنشئ سؤالًا لتبدأ باستقبال الإجابات.
              </p>
            </div>
          ) : (
            questions.map((q) => (
              <div key={q.id} className="border border-rule bg-surface">
                <div className="flex flex-wrap items-center gap-3 border-b border-rule px-6 py-4">
                  <Icon name="info" size={17} className="text-accent" />
                  <h4 className="flex-1 text-[14.5px] font-bold">{q.question}</h4>
                  <a
                    href={`/q/${q.slug}`}
                    target="_blank"
                    className="num text-[11.5px] text-accent"
                    dir="ltr"
                  >
                    /q/{q.slug}
                  </a>
                  <button
                    className="btn btn-ghost !px-3 !py-1.5 text-[11.5px]"
                    disabled={busy}
                    onClick={() =>
                      startTransition(async () => {
                        await toggleQuestionAction(q.id, !q.enabled);
                        setToast(q.enabled ? "تم إيقاف السؤال." : "تم تفعيل السؤال.");
                      })
                    }
                  >
                    {q.enabled ? "إيقاف" : "تفعيل"}
                  </button>
                </div>
                {q.answers.length === 0 ? (
                  <p className="px-6 py-5 text-[12.5px] text-ink-3">
                    لا توجد إجابات بعد.
                  </p>
                ) : (
                  <ul className="divide-y divide-rule">
                    {q.answers.map((a) => (
                      <li key={a.id} className="flex flex-wrap items-start gap-3 px-6 py-4">
                        <div className="min-w-0 flex-1">
                          <p className="text-[11.5px] text-ink-3">
                            {a.senderName ?? "زائر مجهول"} ·{" "}
                            {new Date(a.createdAt).toLocaleString("ar-EG")}
                          </p>
                          <p className="mt-1.5 text-[13.5px] leading-7">{a.answer}</p>
                        </div>
                        <div className="flex gap-2">
                          <button
                            className="btn btn-ghost !px-3 !py-1.5 text-[11.5px]"
                            disabled={busy || a.status === "published"}
                            onClick={() =>
                              startTransition(async () => {
                                await moderateAnswerAction([a.id], "publish");
                                setToast("تم نشر الإجابة.");
                              })
                            }
                          >
                            نشر
                          </button>
                          <button
                            className="btn btn-ghost !px-3 !py-1.5 text-[11.5px] text-accent"
                            disabled={busy}
                            onClick={() =>
                              startTransition(async () => {
                                await moderateAnswerAction([a.id], "delete");
                                setToast("تم حذف الإجابة.");
                              })
                            }
                          >
                            حذف
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* ----------------------- notifications --------------------- */}
      {tab === "notifications" && (
        <div className="mt-8 space-y-4">
          <div className="flex flex-wrap gap-2">
            <button
              className="btn btn-ghost !py-2 text-[12.5px]"
              disabled={busy}
              onClick={() =>
                startTransition(async () => {
                  await markNotificationsAction("all", "read");
                  setToast("تم تعليم كل الإشعارات كمقروءة.");
                })
              }
            >
              <Icon name="check" size={14} />
              تعليم الكل كمقروء
            </button>
            <button
              className="btn btn-ghost !py-2 text-[12.5px]"
              disabled={busy}
              onClick={() =>
                startTransition(async () => {
                  await markNotificationsAction("all", "dismiss");
                  setToast("تم إغلاق كل الإشعارات.");
                })
              }
            >
              <Icon name="x" size={14} />
              إغلاق الكل
            </button>
          </div>

          {notifs.length === 0 ? (
            <div className="border border-dashed border-rule p-12 text-center">
              <Icon name="bell" size={26} className="mx-auto text-ink-3" />
              <p className="mt-4 text-[13.5px] text-ink-3">لا توجد إشعارات.</p>
            </div>
          ) : (
            <ul className="space-y-2">
              {notifs.map((n) => (
                <li
                  key={n.id}
                  className={`flex flex-wrap items-start gap-3 border p-5 ${
                    n.readAt ? "border-rule bg-surface" : "border-accent bg-accent/5"
                  }`}
                >
                  <span
                    className="mt-1.5 h-2 w-2 shrink-0 rounded-full"
                    style={{ background: n.readAt ? "var(--line-strong)" : "var(--accent)" }}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-[13.5px] font-bold">{n.title}</p>
                    {n.body && (
                      <p className="mt-1 text-[12.5px] leading-7 text-ink-2">{n.body}</p>
                    )}
                    <p className="mt-1.5 text-[11px] text-ink-3">
                      {new Date(n.createdAt).toLocaleString("ar-EG")}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    {n.href && (
                      <a href={n.href} className="btn btn-ghost !px-3 !py-1.5 text-[11.5px]">
                        فتح
                      </a>
                    )}
                    <button
                      className="btn btn-ghost !px-3 !py-1.5 text-[11.5px]"
                      disabled={busy}
                      onClick={() =>
                        startTransition(async () => {
                          await markNotificationsAction([n.id], "dismiss");
                        })
                      }
                    >
                      إغلاق
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
