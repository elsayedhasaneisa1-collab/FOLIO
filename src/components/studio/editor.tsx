"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  DndContext,
  closestCenter,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
  arrayMove,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { motion } from "framer-motion";
import { ImageField } from "@/components/image-field";
import type { Block, BlockItem, Design, SocialPlatform } from "@/lib/design";
import {
  BLOCK_META,
  BLOCK_TYPES,
  PLATFORM_LABEL,
  SOCIAL_PLATFORMS,
  designSchema,
  emptyDesign,
} from "@/lib/design";
import { TEMPLATE_PRESETS, templateLayoutOf } from "@/lib/templates";
import { BLOCK_PRESETS, PRESET_GROUPS, buildPreset } from "@/lib/block-presets";
import {
  applyTemplateAction,
  getPageDesignAction,
  listVersionsAction,
  restoreVersionAction,
  saveAsTemplateAction,
  saveDesignAction,
  setVisibilityAction,
} from "@/lib/actions/studio";
import PageRenderer from "@/components/page-renderer";
import { Icon, SocialIcon, type IconName } from "@/components/icons";

type SaveState = "idle" | "dirty" | "saving" | "saved" | "error";

const uid = () => Math.random().toString(36).slice(2, 10);

export function StudioEditor({
  pageId,
  initial,
}: {
  pageId: string;
  initial: {
    design: Design;
    title: string;
    tagline: string;
    templateSlug: string;
    visibility: string;
    slug: string;
  };
}) {
  const [design, setDesign] = useState<Design>(initial.design);
  const [templateSlug, setTemplateSlug] = useState(initial.templateSlug);
  const [title, setTitle] = useState(initial.title);
  const [tagline, setTagline] = useState(initial.tagline);
  const [visibility, setVisibility] = useState(initial.visibility);

  const [tab, setTab] = useState<"blocks" | "design" | "social" | "templates" | "versions">("blocks");
  const [selected, setSelected] = useState<string | null>(null);
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
  const [mobileView, setMobileView] = useState<"edit" | "preview">("edit");
  const [save, setSave] = useState<SaveState>("idle");
  const [banner, setBanner] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [versions, setVersions] = useState<
    { id: string; label: string | null; templateSlug: string; createdAt: Date }[]
  >([]);

  const past = useRef<Design[]>([]);
  const future = useRef<Design[]>([]);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const savesSinceSnapshot = useRef(0);

  /* --------------------------- history -------------------------- */
  const commit = useCallback((next: Design | ((d: Design) => Design)) => {
    setDesign((prev) => {
      past.current = [...past.current.slice(-49), prev];
      future.current = [];
      return typeof next === "function" ? next(prev) : next;
    });
    setSave("dirty");
  }, []);

  const undo = useCallback(() => {
    if (!past.current.length) return;
    setDesign((prev) => {
      const last = past.current[past.current.length - 1];
      past.current = past.current.slice(0, -1);
      future.current = [...future.current, prev];
      return last;
    });
    setSave("dirty");
  }, []);

  const redo = useCallback(() => {
    if (!future.current.length) return;
    setDesign((prev) => {
      const last = future.current[future.current.length - 1];
      future.current = future.current.slice(0, -1);
      past.current = [...past.current, prev];
      return last;
    });
    setSave("dirty");
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      if (!mod) return;
      if (e.key.toLowerCase() === "z") {
        e.preventDefault();
        e.shiftKey ? redo() : undo();
      }
      if (e.key.toLowerCase() === "s") {
        e.preventDefault();
        void flush(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [undo, redo, design, title, tagline, templateSlug]);

  /* -------------------------- autosave -------------------------- */
  const persist = useCallback(
    async (snapshot: boolean) => {
      setSave("saving");
      const res = await saveDesignAction({
        pageId,
        title,
        tagline,
        templateSlug,
        design,
        snapshot,
      });
      if (res.error) {
        setSave("error");
        setBanner({ kind: "err", text: res.error });
        return;
      }
      setSave("saved");
      savesSinceSnapshot.current += 1;
    },
    [design, pageId, tagline, templateSlug, title]
  );

  // Debounced, batched autosave — never one request per keystroke.
  useEffect(() => {
    if (save !== "dirty") return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      void persist(savesSinceSnapshot.current % 12 === 0);
    }, 1100);
    return () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
    };
  }, [save, persist]);

  const flush = useCallback(
    async (snapshot = false) => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
      await persist(snapshot);
    },
    [persist]
  );

  /* ---------------------------- dnd ----------------------------- */
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } })
  );

  const onDragEnd = (e: DragEndEvent) => {
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    commit((d) => {
      const oldIndex = d.blocks.findIndex((b) => b.id === active.id);
      const newIndex = d.blocks.findIndex((b) => b.id === over.id);
      return { ...d, blocks: arrayMove(d.blocks, oldIndex, newIndex) };
    });
  };

  /* --------------------------- blocks --------------------------- */
  const addBlock = (type: (typeof BLOCK_TYPES)[number]) => {
    const block: Block = {
      id: `b_${uid()}`,
      type,
      visible: true,
      title: BLOCK_META[type].label,
      subtitle: "",
      body: "",
      items: [{ id: `i_${uid()}`, title: "عنصر جديد", text: "", url: "" }],
      style: {
        align: "start",
        padding: "md",
        tone: "paper",
        rule: true,
        columns: type === "stats" ? 3 : 2,
      },
    };
    commit((d) => ({ ...d, blocks: [...d.blocks, block] }));
    setSelected(block.id);
    setTab("blocks");
  };

  /** One-tap ready-made section (already filled with sample text). */
  const addPreset = (presetId: string) => {
    const block = buildPreset(presetId, uid);
    if (!block) return;
    commit((d) => ({ ...d, blocks: [...d.blocks, block] }));
    setSelected(block.id);
    setTab("blocks");
  };

  const updateBlock = (id: string, patch: Partial<Block>) =>
    commit((d) => ({
      ...d,
      blocks: d.blocks.map((b) => (b.id === id ? { ...b, ...patch } : b)),
    }));

  const removeBlock = (id: string) => {
    commit((d) => ({ ...d, blocks: d.blocks.filter((b) => b.id !== id) }));
    setSelected(null);
  };

  const layout = templateLayoutOf(templateSlug);
  const previewDesign = useMemo(
    () => ({ ...design, profile: { ...design.profile, name: design.profile.name || title } }),
    [design, title]
  );

  const selectedBlock = design.blocks.find((b) => b.id === selected) ?? null;

  return (
    <div className="flex h-dvh flex-col bg-surface text-ink">
      {/* ------------------------- toolbar ------------------------- */}
      <header className="flex shrink-0 flex-wrap items-center gap-3 border-b border-rule bg-surface-2 px-4 py-3">
        <Link href="/dashboard" className="btn btn-ghost !px-3">
          <Icon name="arrow" size={16} />
          <span className="hidden sm:inline">لوحة التحكم</span>
        </Link>

        <div className="flex items-center gap-2">
          <span className="label hidden text-ink-3 sm:inline">المحرر</span>
          <span className="hidden h-4 w-px bg-rule sm:block" />
          <input
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              setSave("dirty");
            }}
            className="w-[130px] border border-transparent sm:w-[170px] bg-transparent px-2 py-1 text-[15px] font-bold outline-none focus:border-rule-strong"
            aria-label="عنوان الصفحة"
          />
        </div>

        <div className="flex items-center gap-1">
          <button
            onClick={undo}
            disabled={!past.current.length}
            className="btn btn-ghost !px-2.5"
            title="تراجع (Ctrl+Z)"
            aria-label="تراجع"
          >
            <Icon name="undo" size={16} />
          </button>
          <button
            onClick={redo}
            disabled={!future.current.length}
            className="btn btn-ghost !px-2.5"
            title="إعادة (Ctrl+Shift+Z)"
            aria-label="إعادة"
          >
            <Icon name="redo" size={16} />
          </button>
        </div>

        <div className="hidden items-center gap-1 border border-rule p-1 lg:flex">
          {(["desktop", "mobile"] as const).map((d) => (
            <button
              key={d}
              onClick={() => setDevice(d)}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 text-[12px] font-semibold transition-colors ${
                device === d ? "tab-active" : "text-ink-3 hover:text-ink"
              }`}
              aria-pressed={device === d}
            >
              <Icon name={d === "desktop" ? "monitor" : "phone"} size={15} />
              {d === "desktop" ? "كمبيوتر" : "موبايل"}
            </button>
          ))}
        </div>

        <div className="ms-auto flex items-center gap-2">
          <span
            className="label flex items-center gap-2 text-ink-3"
            aria-live="polite"
          >
            {save === "saving" && (
              <>
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-accent" />
                جارٍ الحفظ
              </>
            )}
            {save === "saved" && (
              <>
                <Icon name="check" size={13} className="text-accent" />
                محفوظ
              </>
            )}
            {save === "dirty" && "تعديلات غير محفوظة"}
            {save === "error" && (
              <span className="text-accent">تعذّر الحفظ</span>
            )}
            {save === "idle" && "جاهز"}
          </span>

          <Link
            href={`/preview/${pageId}`}
            target="_blank"
            className="btn btn-ghost"
          >
            <Icon name="eye" size={16} />
            معاينة
          </Link>

          <button className="btn btn-primary" onClick={() => void flush(true)}>
            <Icon name="save" size={16} />
            حفظ
          </button>
        </div>
      </header>

      {banner && (
        <div
          role={banner.kind === "err" ? "alert" : "status"}
          className={`flex items-center justify-between gap-4 px-4 py-2.5 text-[13px] ${
            banner.kind === "err"
              ? "bg-accent text-accent-ink"
              : "bg-brass text-black"
          }`}
        >
          <span>{banner.text}</span>
          <button onClick={() => setBanner(null)} aria-label="إغلاق">
            <Icon name="x" size={15} />
          </button>
        </div>
      )}

      {/* phone / tablet: switch between the editing panel and the live preview */}
      <div className="flex shrink-0 border-b border-rule bg-surface-2 lg:hidden" role="tablist">
        {([
          ["edit", "التحرير"],
          ["preview", "المعاينة"],
        ] as const).map(([k, label]) => (
          <button
            key={k}
            role="tab"
            aria-selected={mobileView === k}
            onClick={() => setMobileView(k)}
            className={`flex-1 py-2.5 text-[13px] font-bold transition-colors ${
              mobileView === k ? "tab-active" : "text-ink-3"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        {/* ------------------------- side panel --------------------- */}
        <aside
          className={`min-h-0 w-full flex-1 flex-col border-s border-rule bg-surface-2 lg:flex lg:w-[360px] lg:flex-none lg:shrink-0 ${
            mobileView === "edit" ? "flex" : "hidden"
          }`}
        >
          <nav className="flex shrink-0 flex-wrap gap-1 border-b border-rule p-2">
            {(
              [
                ["blocks", "الأقسام", "layers"],
                ["design", "التصميم", "spark"],
                ["social", "روابطي", "share"],
                ["templates", "القوالب", "grid"],
                ["versions", "النسخ", "clock"],
              ] as const
            ).map(([k, label, icon]) => (
              <button
                key={k}
                onClick={() => setTab(k)}
                className={`flex items-center gap-1.5 px-2.5 py-2 text-[12px] font-semibold transition-colors ${
                  tab === k ? "tab-active" : "text-ink-3 hover:text-ink"
                }`}
                aria-pressed={tab === k}
              >
                <Icon name={icon as IconName} size={14} />
                {label}
              </button>
            ))}
          </nav>

          <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto p-4">
            {tab === "blocks" && (
              <BlocksPanel
                design={design}
                selected={selected}
                onSelect={setSelected}
                onAdd={addBlock}
                onAddPreset={addPreset}
                onUpdate={updateBlock}
                onRemove={removeBlock}
                onReorder={(fromId, toId) =>
                  commit((d) => {
                    const i = d.blocks.findIndex((b) => b.id === fromId);
                    const j = d.blocks.findIndex((b) => b.id === toId);
                    if (i < 0 || j < 0) return d;
                    return { ...d, blocks: arrayMove(d.blocks, i, j) };
                  })
                }
                onMove={(id, dir) =>
                  commit((d) => {
                    const i = d.blocks.findIndex((b) => b.id === id);
                    const j = i + dir;
                    if (i < 0 || j < 0 || j >= d.blocks.length) return d;
                    return { ...d, blocks: arrayMove(d.blocks, i, j) };
                  })
                }
                onToggle={(id) =>
                  commit((d) => ({
                    ...d,
                    blocks: d.blocks.map((b) =>
                      b.id === id ? { ...b, visible: !b.visible } : b
                    ),
                  }))
                }
              />
            )}

            {tab === "design" && (
              <DesignPanel design={design} commit={commit} tagline={tagline} setTagline={(v)=>{setTagline(v);setSave("dirty");}} />
            )}

            {tab === "social" && <SocialPanel design={design} commit={commit} />}

            {tab === "templates" && (
              <TemplatesPanel
                current={templateSlug}
                onApply={async (slug) => {
                  const res = await applyTemplateAction(pageId, slug);
                  if (res.error) {
                    setBanner({ kind: "err", text: res.error });
                    return;
                  }
                  setTemplateSlug(slug);
                  if (res.design) setDesign(res.design);
                  setSave("saved");
                  setBanner({
                    kind: "ok",
                    text: "تم تطبيق القالب مع الحفاظ على محتواك.",
                  });
                }}
                onSaveAsTemplate={async () => {
                  const name = prompt("اسم القالب الشخصي:");
                  if (!name) return;
                  const res = await saveAsTemplateAction(pageId, name);
                  setBanner({
                    kind: res.error ? "err" : "ok",
                    text: res.error ?? "تم إرسال القالب للمراجعة.",
                  });
                }}
              />
            )}

            {tab === "versions" && (
              <VersionsPanel
                versions={versions}
                onLoad={async () => setVersions(await listVersionsAction(pageId))}
                onRestore={async (id) => {
                  const res = await restoreVersionAction(pageId, id);
                  if (res.error) {
                    setBanner({ kind: "err", text: res.error });
                    return;
                  }
                  if (res.design) setDesign(res.design);
                  setBanner({ kind: "ok", text: "تمت استعادة النسخة." });
                }}
              />
            )}
          </div>

          {/* publish bar */}
          <div className="shrink-0 border-t border-rule p-4">
            <label className="label mb-2 block text-ink-3">حالة النشر</label>
            <select
              value={visibility}
              onChange={async (e) => {
                const v = e.target.value;
                const res = await setVisibilityAction(pageId, v as never);
                if (res.error) {
                  setBanner({ kind: "err", text: res.error });
                  return;
                }
                setVisibility(v);
                setBanner({
                  kind: "ok",
                  text:
                    v === "published"
                      ? "تم نشر الصفحة. الرابط يعمل الآن."
                      : "تم تحديث حالة الصفحة.",
                });
              }}
              className="field"
            >
              <option value="draft">مسودة</option>
              <option value="published">منشورة</option>
              <option value="unlisted">غير مدرجة</option>
              <option value="private">خاصة</option>
              <option value="maintenance">قيد الصيانة</option>
            </select>
            <p className="mt-2 text-[11px] leading-6 text-ink-3">
              النشر يتطلب حسابًا مفعَّلًا. الصفحة الخاصة لا تظهر للزوّار.
            </p>
            <Link
              href={`/@${initial.slug}`}
              target="_blank"
              className="btn btn-ghost mt-3 w-full"
            >
              <Icon name="external" size={15} />
              فتح الرابط العام
            </Link>
          </div>
        </aside>

        {/* --------------------------- canvas ---------------------- */}
        <main
          className={`min-h-0 min-w-0 flex-1 overflow-y-auto bg-surface-3 p-3 lg:block lg:p-6 ${
            mobileView === "preview" ? "block" : "hidden"
          }`}
        >
          <div
            className="mx-auto transition-[max-width] duration-300"
            style={{ maxWidth: device === "mobile" ? 400 : 1120 }}
          >
            <div
              className="overflow-hidden border border-rule-strong bg-surface"
              style={{ boxShadow: "0 30px 60px -34px rgba(0,0,0,.45)" }}
            >
              <div className="flex items-center gap-2 border-b border-rule px-4 py-2">
                <span className="h-2.5 w-2.5 rounded-full bg-accent" />
                <span className="num text-[11px] text-ink-3" dir="ltr">
                  folio.app/@{initial.slug}
                </span>
                <span className="label ms-auto text-ink-3">
                  {device === "mobile" ? "MOBILE" : "DESKTOP"}
                </span>
              </div>
              <div className="max-h-[calc(100dvh-190px)] overflow-y-auto">
                <PageRenderer
                  design={previewDesign}
                  layout={layout}
                  pageUrl={`/preview/${pageId}`}
                  pageTitle={title}
                  preview
                  embedded
                />
              </div>
            </div>
          </div>
        </main>
      </div>

      {selectedBlock && (
        <span className="sr-only">{selectedBlock.title}</span>
      )}
    </div>
  );
}

/* =========================== panels ============================== */

function BlocksPanel(props: {
  design: Design;
  selected: string | null;
  onSelect: (id: string | null) => void;
  onAdd: (t: (typeof BLOCK_TYPES)[number]) => void;
  onAddPreset: (presetId: string) => void;
  onUpdate: (id: string, patch: Partial<Block>) => void;
  onRemove: (id: string) => void;
  onMove: (id: string, dir: -1 | 1) => void;
  onToggle: (id: string) => void;
  onReorder: (fromId: string, toId: string) => void;
}) {
  const { design, selected, onSelect } = props;
  const block = design.blocks.find((b) => b.id === selected) ?? null;
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } })
  );

  return (
    <div className="space-y-6">
      {!block && (
        <>
          <section>
            <p className="label mb-1 text-ink-3">أقسام جاهزة</p>
            <p className="mb-3 text-[11.5px] leading-6 text-ink-3">
              اضغط على القسم وهيتضاف مكتوب فيه كلام تجريبي — غيّر الكلام بتاعك بس.
            </p>
            {(Object.keys(PRESET_GROUPS) as (keyof typeof PRESET_GROUPS)[]).map((g) => (
              <div key={g} className="mb-3">
                <p className="mb-1.5 text-[11px] font-semibold text-ink-2">{PRESET_GROUPS[g]}</p>
                <div className="grid grid-cols-2 gap-2">
                  {BLOCK_PRESETS.filter((p) => p.group === g).map((p) => (
                    <button
                      key={p.id}
                      onClick={() => props.onAddPreset(p.id)}
                      className="flex items-start gap-2.5 border border-rule bg-surface p-3 text-start transition-colors hover:border-accent hover:text-accent"
                    >
                      <Icon name={p.icon as IconName} size={16} />
                      <span>
                        <span className="block text-[12.5px] font-semibold leading-5">{p.label}</span>
                        <span className="block text-[10.5px] leading-4 text-ink-3">{p.hint}</span>
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </section>

          <section>
            <p className="label mb-3 text-ink-3">أضف قسمًا فاضيًا</p>
            <div className="grid grid-cols-2 gap-2">
              {BLOCK_TYPES.map((t) => (
                <button
                  key={t}
                  onClick={() => props.onAdd(t)}
                  className="flex items-start gap-2.5 border border-rule bg-surface p-3 text-start transition-colors hover:border-accent hover:text-accent"
                >
                  <Icon name={BLOCK_META[t].icon as IconName} size={16} />
                  <span className="text-[12.5px] font-semibold leading-5">
                    {BLOCK_META[t].label}
                  </span>
                </button>
              ))}
            </div>
          </section>

          <section>
            <p className="label mb-3 text-ink-3">ترتيب الأقسام</p>
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragEnd={(e: DragEndEvent) => {
                const { active, over } = e;
                if (over && active.id !== over.id) {
                  props.onReorder(String(active.id), String(over.id));
                }
              }}
            >
              <SortableContext
                items={design.blocks.map((b) => b.id)}
                strategy={verticalListSortingStrategy}
              >
                <div className="space-y-2">
                  {design.blocks.map((b) => (
                    <SortableRow
                      key={b.id}
                      block={b}
                      onSelect={onSelect}
                      onMove={props.onMove}
                      onToggle={props.onToggle}
                    />
                  ))}
                </div>
              </SortableContext>
            </DndContext>
          </section>
        </>
      )}

      {block && (
        <BlockInspector
          block={block}
          onBack={() => onSelect(null)}
          onUpdate={(p) => props.onUpdate(block.id, p)}
          onRemove={() => props.onRemove(block.id)}
        />
      )}
    </div>
  );
}

function SortableRow({
  block,
  onSelect,
  onMove,
  onToggle,
}: {
  block: Block;
  onSelect: (id: string) => void;
  onMove: (id: string, dir: -1 | 1) => void;
  onToggle: (id: string) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: block.id });

  return (
    <div
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.5 : 1,
      }}
      className="flex items-center gap-2 border border-rule bg-surface p-2"
    >
      <button
        {...attributes}
        {...listeners}
        className="cursor-grab text-ink-3 hover:text-ink"
        aria-label="سحب لإعادة الترتيب"
      >
        <Icon name="grip" size={16} />
      </button>
      <button
        onClick={() => onSelect(block.id)}
        className="flex-1 text-start text-[13px] font-semibold"
      >
        {block.title || BLOCK_META[block.type].label}
        <span className="label mt-0.5 block text-ink-3">
          {BLOCK_META[block.type].label}
        </span>
      </button>
      <button
        onClick={() => onToggle(block.id)}
        className="text-ink-3 hover:text-ink"
        aria-label={block.visible ? "إخفاء القسم" : "إظهار القسم"}
        title={block.visible ? "مخفي عن الزوّار" : "ظاهر للزوّار"}
      >
        <Icon name={block.visible ? "eye" : "eye-off"} size={15} />
      </button>
      <button
        onClick={() => onMove(block.id, -1)}
        className="text-ink-3 hover:text-ink"
        aria-label="تحريك لأعلى"
      >
        <Icon name="chevron" size={14} className="rotate-[-90deg]" />
      </button>
      <button
        onClick={() => onMove(block.id, 1)}
        className="text-ink-3 hover:text-ink"
        aria-label="تحريك لأسفل"
      >
        <Icon name="chevron" size={14} className="rotate-90" />
      </button>
    </div>
  );
}

function BlockInspector({
  block,
  onUpdate,
  onRemove,
  onBack,
}: {
  block: Block;
  onUpdate: (p: Partial<Block>) => void;
  onRemove: () => void;
  onBack: () => void;
}) {
  const setItem = (id: string, patch: Partial<BlockItem>) =>
    onUpdate({
      items: block.items.map((i) => (i.id === id ? { ...i, ...patch } : i)),
    });

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <button onClick={onBack} className="flex items-center gap-2 text-[13px] font-semibold">
          <Icon name="arrow" size={15} />
          كل الأقسام
        </button>
        <button
          onClick={onRemove}
          className="flex items-center gap-1.5 text-[12.5px] text-accent"
        >
          <Icon name="trash" size={15} />
          حذف القسم
        </button>
      </div>

      <hr className="rule" />

      <div>
        <p className="label mb-2 text-ink-3">العنوان</p>
        <input
          className="field"
          value={block.title}
          onChange={(e) => onUpdate({ title: e.target.value.slice(0, 90) })}
        />
      </div>

      <div>
        <p className="label mb-2 text-ink-3">عنوان فرعي</p>
        <input
          className="field"
          value={block.subtitle ?? ""}
          onChange={(e) => onUpdate({ subtitle: e.target.value.slice(0, 180) })}
        />
      </div>

      <div>
        <p className="label mb-2 text-ink-3">النص</p>
        <textarea
          className="field resize-y"
          rows={4}
          value={block.body ?? ""}
          onChange={(e) => onUpdate({ body: e.target.value.slice(0, 1600) })}
        />
      </div>

      {block.type === "video" && (
        <div>
          <p className="label mb-2 text-ink-3">رابط الفيديو (YouTube / Vimeo)</p>
          <input
            className="field"
            dir="ltr"
            placeholder="https://…"
            value={block.embed ?? ""}
            onChange={(e) => onUpdate({ embed: e.target.value.slice(0, 600) })}
          />
        </div>
      )}

      {/* items */}
      <div>
        <div className="mb-3 flex items-center justify-between">
          <p className="label text-ink-3">العناصر ({block.items.length})</p>
          <button
            onClick={() =>
              onUpdate({
                items: [
                  ...block.items,
                  { id: `i_${uid()}`, title: "عنصر جديد", text: "", url: "" },
                ],
              })
            }
            className="flex items-center gap-1.5 text-[12px] font-semibold text-accent"
          >
            <Icon name="plus" size={14} />
            إضافة
          </button>
        </div>

        <div className="space-y-3">
          {block.items.map((it, idx) => (
            <div key={it.id} className="border border-rule p-3">
              <div className="mb-2 flex items-center justify-between">
                <span className="num text-[11px] text-ink-3">
                  {String(idx + 1).padStart(2, "0")}
                </span>
                <button
                  onClick={() =>
                    onUpdate({ items: block.items.filter((x) => x.id !== it.id) })
                  }
                  className="text-ink-3 hover:text-accent"
                  aria-label="حذف العنصر"
                >
                  <Icon name="trash" size={14} />
                </button>
              </div>

              <div className="space-y-2">
                <input
                  className="field !py-2 text-[13px]"
                  placeholder="العنوان"
                  value={it.title ?? ""}
                  onChange={(e) => setItem(it.id, { title: e.target.value.slice(0, 90) })}
                />
                <textarea
                  className="field !py-2 text-[13px]"
                  rows={2}
                  placeholder="الوصف"
                  value={it.text ?? ""}
                  onChange={(e) => setItem(it.id, { text: e.target.value.slice(0, 900) })}
                />
                <input
                  className="field !py-2 text-[12px]"
                  dir="ltr"
                  placeholder="https://…"
                  value={it.url ?? ""}
                  onChange={(e) => setItem(it.id, { url: e.target.value.slice(0, 600) })}
                />
                {block.type === "skills" && (
                  <label className="flex items-center gap-3 text-[12px]">
                    <span className="w-16 text-ink-3">النسبة</span>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={it.level ?? 0}
                      onChange={(e) =>
                        setItem(it.id, { level: Number(e.target.value) })
                      }
                      className="flex-1 accent-[var(--accent)]"
                    />
                    <span className="num w-8">{it.level ?? 0}%</span>
                  </label>
                )}
                {(block.type === "stats" || block.type === "achievements") && (
                  <input
                    className="field !py-2 text-[13px]"
                    placeholder={block.type === "stats" ? "القيمة (٢٤)" : "السنة / التاريخ"}
                    value={(block.type === "stats" ? it.value : it.meta) ?? ""}
                    onChange={(e) =>
                      setItem(
                        it.id,
                        block.type === "stats"
                          ? { value: e.target.value.slice(0, 24) }
                          : { meta: e.target.value.slice(0, 70) }
                      )
                    }
                  />
                )}
                {(block.type === "projects" ||
                  block.type === "gallery" ||
                  block.type === "about" ||
                  block.type === "important") && (
                  <input
                    className="field !py-2 text-[12px]"
                    dir="ltr"
                    placeholder="رابط الصورة https://…"
                    value={it.image ?? ""}
                    onChange={(e) =>
                      setItem(it.id, { image: e.target.value.slice(0, 600) })
                    }
                  />
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* style */}
      <div className="space-y-4 border border-rule p-3">
        <p className="label text-ink-3">تنسيق القسم</p>

        <Segmented
          label="المحاذاة"
          value={block.style.align}
          options={[
            ["start", "يمين"],
            ["center", "وسط"],
            ["end", "يسار"],
          ]}
          onChange={(v) => onUpdate({ style: { ...block.style, align: v as never } })}
        />
        <Segmented
          label="المسافات"
          value={block.style.padding}
          options={[
            ["sm", "ضيقة"],
            ["md", "متوسطة"],
            ["lg", "واسعة"],
          ]}
          onChange={(v) => onUpdate({ style: { ...block.style, padding: v as never } })}
        />
        <Segmented
          label="الخلفية"
          value={block.style.tone}
          options={[
            ["paper", "ورق"],
            ["ink", "حبر"],
            ["accent", "لون"],
            ["brass", "نحاسي"],
          ]}
          onChange={(v) => onUpdate({ style: { ...block.style, tone: v as never } })}
        />
        <Segmented
          label="الأعمدة"
          value={String(block.style.columns)}
          options={[
            ["1", "١"],
            ["2", "٢"],
            ["3", "٣"],
          ]}
          onChange={(v) =>
            onUpdate({ style: { ...block.style, columns: Number(v) as never } })
          }
        />

        <label className="flex items-center gap-2.5 text-[13px]">
          <input
            type="checkbox"
            checked={block.style.rule}
            onChange={(e) =>
              onUpdate({ style: { ...block.style, rule: e.target.checked } })
            }
            className="h-4 w-4 accent-[var(--accent)]"
          />
          إظهار الخط الفاصل
        </label>

        <label className="flex items-center gap-2.5 text-[13px]">
          <input
            type="checkbox"
            checked={block.visible}
            onChange={(e) => onUpdate({ visible: e.target.checked })}
            className="h-4 w-4 accent-[var(--accent)]"
          />
          إظهار القسم في الصفحة المنشورة
        </label>
      </div>
    </div>
  );
}

function Segmented({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: [string, string][];
  onChange: (v: string) => void;
}) {
  return (
    <div>
      <p className="mb-2 text-[12px] text-ink-3">{label}</p>
      <div className="flex border border-rule">
        {options.map(([v, l]) => (
          <button
            key={v}
            onClick={() => onChange(v)}
            className={`flex-1 py-2 text-[12px] font-semibold transition-colors ${
              value === v ? "tab-active" : "text-ink-3 hover:text-ink"
            }`}
            aria-pressed={value === v}
          >
            {l}
          </button>
        ))}
      </div>
    </div>
  );
}

function DesignPanel({
  design,
  commit,
  tagline,
  setTagline,
}: {
  design: Design;
  commit: (d: Design | ((p: Design) => Design)) => void;
  tagline: string;
  setTagline: (v: string) => void;
}) {
  const setProfile = (patch: Partial<Design["profile"]>) =>
    commit((d) => ({ ...d, profile: { ...d.profile, ...patch } }));
  const setTheme = (patch: Partial<Design["theme"]>) =>
    commit((d) => ({ ...d, theme: { ...d.theme, ...patch } }));

  return (
    <div className="space-y-6">
      <section className="space-y-3">
        <p className="label text-ink-3">الملف الشخصي</p>
        <div>
          <p className="mb-2 text-[12px] text-ink-3">الاسم</p>
          <input
            className="field"
            value={design.profile.name}
            onChange={(e) => setProfile({ name: e.target.value.slice(0, 60) })}
          />
        </div>
        <div>
          <p className="mb-2 text-[12px] text-ink-3">الوصف المختصر</p>
          <input
            className="field"
            value={tagline}
            onChange={(e) => setTagline(e.target.value.slice(0, 140))}
          />
        </div>
        <div>
          <p className="mb-2 text-[12px] text-ink-3">النبذة</p>
          <textarea
            className="field resize-y"
            rows={4}
            value={design.profile.bio}
            onChange={(e) => setProfile({ bio: e.target.value.slice(0, 900) })}
          />
        </div>
        <div>
          <p className="mb-2 text-[12px] text-ink-3">الصورة الشخصية</p>
          <ImageField
            kind="avatar"
            value={design.profile.avatarUrl}
            onChange={(url) => setProfile({ avatarUrl: url })}
            placeholder="رابط صورة https اختياري"
          />
        </div>
        <AvatarPicker
          onPick={(url) => setProfile({ avatarUrl: url })}
          current={design.profile.avatarUrl}
        />
        <div>
          <p className="mb-2 text-[12px] text-ink-3">صورة الغلاف</p>
          <ImageField kind="image" value={design.profile.coverUrl} onChange={(url) => setProfile({ coverUrl: url })} placeholder="رابط صورة https اختياري" />
          <p className="mt-2 text-[11px] text-ink-3">الصورة بتظهر بعرض كبير، وبتتظبط تلقائيًا على الموبايل والكمبيوتر. تقدر تفعّل العلامة المائية من إعدادات الصفحة لتوضيح ملكية الصور.</p>
        </div>
        <div>
          <p className="mb-2 text-[12px] text-ink-3">فيديو الغلاف (اختياري)</p>
          <input className="field" dir="ltr" value={design.profile.coverVideoUrl ?? ""} placeholder="https://example.com/cover.mp4" onChange={(e) => setProfile({ coverVideoUrl: e.target.value.slice(0, 600) })}/>
          <p className="mt-2 text-[11px] leading-6 text-ink-3">استخدم رابط HTTPS مباشر لفيديو MP4 أو WebM مستضاف خارجيًا. الفيديو لا يُرفع إلى Supabase لتوفير المساحة والتحميل. عند وضع فيديو، هيظهر بدل صورة الغلاف. حماية الصور تمنع بعض طرق النسخ السهلة فقط؛ لا يوجد موقع يقدر يمنع لقطة الشاشة بشكل مضمون.</p>
        </div>
      </section>

      <hr className="rule" />

      <section className="space-y-4">
        <p className="label text-ink-3">المظهر</p>

        <Segmented
          label="الوضع"
          value={design.theme.mode}
          options={[
            ["light", "فاتح"],
            ["dark", "داكن"],
            ["auto", "تلقائي"],
          ]}
          onChange={(v) => setTheme({ mode: v as never })}
        />

        <div>
          <p className="mb-2 text-[12px] text-ink-3">شكل الغلاف</p>
          <div className="grid grid-cols-2 gap-2">
            {[["solar","المجموعة الشمسية"],["luxury","فاخر"],["glass","زجاجي"],["creative","إبداعي"]].map(([v,label]) => <button key={v} type="button" onClick={() => setTheme({ heroTemplate: v as "solar" | "luxury" | "glass" | "creative" })} className={`rounded-lg border px-3 py-3 text-sm ${design.theme.heroTemplate === v ? "border-[var(--accent)] bg-[var(--accent)]/10" : "border-rule"}`}>{label}</button>)}
          </div>
          <p className="mt-2 text-[11px] leading-6 text-ink-3">القالب بيظهر كخلفية للغلاف لما تمسح صورة الغلاف والفيديو من الحقول فوق. لو فيه صورة أو فيديو محفوظ، هو اللي بيظهر بدل تصميم القالب.</p>
        </div>
        <div>
          <p className="mb-2 text-[12px] text-ink-3">اللون الأساسي</p>
          <div className="flex flex-wrap items-center gap-2">
            {[
              "#d2452b",
              "#161311",
              "#c2506a",
              "#2f6f8f",
              "#3ddc84",
              "#e0563b",
              "#f2c14e",
              "#b8912f",
            ].map((c) => (
              <button
                key={c}
                onClick={() => setTheme({ accent: c })}
                className="h-9 w-9 border transition-transform hover:scale-110"
                style={{
                  background: c,
                  borderColor:
                    design.theme.accent === c ? "var(--text)" : "transparent",
                }}
                aria-label={`اللون ${c}`}
              />
            ))}
            <input
              type="color"
              value={design.theme.accent}
              onChange={(e) => setTheme({ accent: e.target.value })}
              className="h-9 w-12 border border-rule"
              aria-label="لون مخصص"
            />
          </div>
        </div>

        <div>
          <p className="mb-2 text-[12px] text-ink-3">اللون الثانوي</p>
          <div className="flex items-center gap-3"><input type="color" value={design.theme.secondary ?? "#8b5cf6"} onChange={(e) => setTheme({ secondary: e.target.value })} className="h-10 w-14"/><span className="text-xs text-ink-3">اختار لون يكمل اللون الأساسي.</span></div>
        </div>
        <div>
          <p className="mb-2 text-[12px] text-ink-3">لون خلفية الصفحة</p>
          <div className="flex items-center gap-3"><input type="color" value={design.theme.pageBackground ?? (design.theme.mode === "dark" ? "#12100d" : "#f7f2ea")} onChange={(e) => setTheme({ pageBackground: e.target.value })} className="h-10 w-14"/><button type="button" className="btn btn-ghost !py-2 text-xs" onClick={() => setTheme({ pageBackground: undefined })}>رجوع للون التلقائي</button></div>
        </div>
        <Segmented
          label="الخط"
          value={design.theme.font}
          options={[
            ["tajawal", "طجوال"],
            ["reem", "ريم"],
            ["space", "Space"],
          ]}
          onChange={(v) => setTheme({ font: v as never })}
        />
        <Segmented
          label="الكثافة"
          value={design.theme.density}
          options={[
            ["compact", "مضغوط"],
            ["cozy", "مريح"],
            ["airy", "واسع"],
          ]}
          onChange={(v) => setTheme({ density: v as never })}
        />

        <label className="flex items-center gap-2.5 text-[13px]">
          <input
            type="checkbox"
            checked={design.theme.grain}
            onChange={(e) => setTheme({ grain: e.target.checked })}
            className="h-4 w-4 accent-[var(--accent)]"
          />
          ملمس الورق
        </label>

        <div>
          <p className="mb-2 text-[12px] text-ink-3">
            استدارة الحواف ({design.theme.radius}px)
          </p>
          <input
            type="range"
            min={0}
            max={28}
            value={design.theme.radius}
            onChange={(e) => setTheme({ radius: Number(e.target.value) })}
            className="w-full accent-[var(--accent)]"
          />
        </div>
      </section>

      <hr className="rule" />

      <section className="space-y-3">
        <p className="label text-ink-3">المقدمة التفاعلية</p>
        <label className="flex items-center gap-2.5 text-[13px]">
          <input
            type="checkbox"
            checked={design.intro.enabled}
            onChange={(e) =>
              commit((d) => ({
                ...d,
                intro: { ...d.intro, enabled: e.target.checked },
              }))
            }
            className="h-4 w-4 accent-[var(--accent)]"
          />
          تشغيل المقدمة قبل عرض الصفحة
        </label>
        <Segmented
          label="نوع المقدمة"
          value={design.intro.kind}
          options={[
            ["none", "بدون"],
            ["fade", "تلاشي"],
            ["split", "خط"],
            ["rings", "دوائر"],
          ]}
          onChange={(v) =>
            commit((d) => ({ ...d, intro: { ...d.intro, kind: v as never } }))
          }
        />
        <p className="text-[11px] leading-6 text-ink-3">
          المقدمة تتخطّى تلقائيًا وتتوقف عن الحركة لمن يفعّل «تقليل الحركة» في
          نظامه.
        </p>
      </section>
    </div>
  );
}

function AvatarPicker({
  onPick,
  current,
}: {
  onPick: (url: string) => void;
  current: string;
}) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<
    { id: string; label: string; group: string; url: string }[]
  >([]);
  const [group, setGroup] = useState<"all" | "youth" | "fem">("all");

  useEffect(() => {
    if (!open) return;
    fetch("/api/avatars")
      .then((r) => r.json())
      .then((d) => setItems(d.items ?? []))
      .catch(() => setItems([]));
  }, [open]);

  const filtered = items.filter((i) => group === "all" || i.group === group);

  return (
    <div>
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-2 text-[12.5px] font-semibold text-accent"
        type="button"
      >
        <Icon name="image" size={15} />
        {open ? "إغلاق المكتبة" : "اختيار من مكتبة الصور الجاهزة"}
      </button>

      {open && (
        <div className="mt-3 border border-rule p-3">
          <div className="mb-3 flex gap-1">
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
                className={`px-2.5 py-1.5 text-[11.5px] font-semibold ${
                  group === k ? "tab-active" : "text-ink-3 hover:text-ink"
                }`}
              >
                {l}
              </button>
            ))}
          </div>

          {filtered.length === 0 ? (
            <p className="text-[12px] text-ink-3">
              لا توجد صور في هذه المجموعة بعد.
            </p>
          ) : (
            <div className="grid grid-cols-5 gap-2">
              {filtered.map((it) => (
                <button
                  key={it.id}
                  onClick={() => onPick(it.url)}
                  className="aspect-square overflow-hidden border transition-transform hover:scale-105"
                  style={{
                    borderColor:
                      current === it.url ? "var(--accent)" : "var(--line)",
                  }}
                  title={it.label}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={it.url} alt={it.label} className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          )}

          <p className="mt-3 text-[11px] leading-6 text-ink-3">
            اختيارك لمجموعة الصور لا يعني شيئًا عن هويتك، ويمكنك رفع صورتك الخاصة
            أو ترك الصورة فارغة.
          </p>
          {current && (
            <button
              onClick={() => onPick("")}
              className="mt-2 text-[12px] text-accent"
              type="button"
            >
              إزالة الصورة الحالية
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function SocialPanel({
  design,
  commit,
}: {
  design: Design;
  commit: (d: Design | ((p: Design) => Design)) => void;
}) {
  const s = design.social;

  const update = (patch: Partial<Design["social"]>) =>
    commit((d) => ({ ...d, social: { ...d.social, ...patch } }));

  return (
    <div className="space-y-6">
      <div>
        <p className="label mb-3 text-ink-3">روابطي</p>
        <p className="text-[12px] leading-7 text-ink-2">
          أضف روابط حساباتك. الروابط الخارجية يجب أن تبدأ بـ https فقط، وتُفتح في
          تبويب جديد. إذا لم تُضف روابط، لن يظهر القسم في صفحتك.
        </p>
      </div>

      <div className="space-y-3">
        {s.items.map((it, idx) => (
          <div key={it.id} className="border border-rule p-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="flex items-center gap-2">
                <SocialIcon platform={it.platform} size={16} />
                <span className="num text-[11px] text-ink-3">
                  {String(idx + 1).padStart(2, "0")}
                </span>
              </span>
              <div className="flex items-center gap-1">
                <button
                  onClick={() =>
                    update({
                      items:
                        idx > 0
                          ? arrayMove(s.items, idx, idx - 1)
                          : s.items,
                    })
                  }
                  className="text-ink-3 hover:text-ink"
                  aria-label="تحريك لأعلى"
                >
                  <Icon name="chevron" size={13} className="rotate-[-90deg]" />
                </button>
                <button
                  onClick={() =>
                    update({
                      items:
                        idx < s.items.length - 1
                          ? arrayMove(s.items, idx, idx + 1)
                          : s.items,
                    })
                  }
                  className="text-ink-3 hover:text-ink"
                  aria-label="تحريك لأسفل"
                >
                  <Icon name="chevron" size={13} className="rotate-90" />
                </button>
                <button
                  onClick={() =>
                    update({ items: s.items.filter((x) => x.id !== it.id) })
                  }
                  className="text-ink-3 hover:text-accent"
                  aria-label="حذف الرابط"
                >
                  <Icon name="trash" size={14} />
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <select
                className="field !py-2 text-[12.5px]"
                value={it.platform}
                onChange={(e) =>
                  update({
                    items: s.items.map((x) =>
                      x.id === it.id
                        ? { ...x, platform: e.target.value as SocialPlatform }
                        : x
                    ),
                  })
                }
                aria-label="المنصة"
              >
                {SOCIAL_PLATFORMS.map((p) => (
                  <option key={p} value={p}>
                    {PLATFORM_LABEL[p]}
                  </option>
                ))}
              </select>
              <input
                className="field !py-2 text-[12px]"
                dir="ltr"
                placeholder="https://…"
                value={it.url}
                onChange={(e) =>
                  update({
                    items: s.items.map((x) =>
                      x.id === it.id ? { ...x, url: e.target.value.slice(0, 600) } : x
                    ),
                  })
                }
              />
              <input
                className="field !py-2 text-[12.5px]"
                placeholder="اسم مخصص (اختياري)"
                value={it.label ?? ""}
                onChange={(e) =>
                  update({
                    items: s.items.map((x) =>
                      x.id === it.id ? { ...x, label: e.target.value.slice(0, 40) } : x
                    ),
                  })
                }
              />
            </div>
          </div>
        ))}

        <button
          onClick={() =>
            update({
              items: [
                ...s.items,
                {
                  id: `s_${uid()}`,
                  platform: "instagram",
                  url: "https://",
                  label: "",
                },
              ],
            })
          }
          className="flex w-full items-center justify-center gap-2 border border-dashed border-rule-strong py-3 text-[12.5px] font-semibold text-ink-2 hover:border-accent hover:text-accent"
        >
          <Icon name="plus" size={15} />
          إضافة رابط
        </button>
      </div>

      <hr className="rule" />

      <Segmented
        label="شكل العرض"
        value={s.display}
        options={[
          ["icons", "أيقونات"],
          ["labels", "مع الأسماء"],
        ]}
        onChange={(v) => update({ display: v as never })}
      />
      <Segmented
        label="حجم الأيقونات"
        value={s.size}
        options={[
          ["sm", "صغير"],
          ["md", "متوسط"],
          ["lg", "كبير"],
        ]}
        onChange={(v) => update({ size: v as never })}
      />
      <Segmented
        label="المحاذاة"
        value={s.align}
        options={[
          ["start", "يمين"],
          ["center", "وسط"],
          ["end", "يسار"],
        ]}
        onChange={(v) => update({ align: v as never })}
      />

      <div>
        <p className="mb-2 text-[12px] text-ink-3">
          المسافة بين الروابط ({s.gap}px)
        </p>
        <input
          type="range"
          min={0}
          max={48}
          value={s.gap}
          onChange={(e) => update({ gap: Number(e.target.value) })}
          className="w-full accent-[var(--accent)]"
        />
      </div>
    </div>
  );
}

function TemplatesPanel({
  current,
  onApply,
  onSaveAsTemplate,
}: {
  current: string;
  onApply: (slug: string) => void;
  onSaveAsTemplate: () => void;
}) {
  return (
    <div className="space-y-4">
      <p className="text-[12px] leading-7 text-ink-2">
        تطبيق قالب جديد يغيّر المظهر ويحافظ على نصوصك وصورك قدر الإمكان.
      </p>

      {TEMPLATE_PRESETS.map((t) => {
        const active = t.slug === current;
        return (
          <motion.button
            key={t.slug}
            whileHover={{ y: -2 }}
            onClick={() => onApply(t.slug)}
            className={`block w-full border p-3 text-start transition-colors ${
              active ? "border-accent bg-accent/8" : "border-rule hover:border-rule-strong"
            }`}
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[14px] font-bold">{t.nameAr}</p>
                <p className="label mt-1 text-ink-3" dir="ltr">
                  {t.name}
                </p>
              </div>
              <span
                className="h-6 w-6 border"
                style={{ background: t.design.theme?.accent }}
              />
            </div>
            <p className="mt-2 text-[11.5px] leading-6 text-ink-2">
              {t.description}
            </p>
          </motion.button>
        );
      })}

      <hr className="rule" />

      <button onClick={onSaveAsTemplate} className="btn btn-ghost w-full">
        <Icon name="save" size={15} />
        حفظ تصميمي كقالب شخصي
      </button>
      <p className="text-[11px] leading-6 text-ink-3">
        القوالب المُرسلة لا تُنشر في المعرض إلا بعد مراجعة وموافقة الإدارة.
      </p>
    </div>
  );
}

function VersionsPanel({
  versions,
  onLoad,
  onRestore,
}: {
  versions: { id: string; label: string | null; templateSlug: string; createdAt: Date }[];
  onLoad: () => Promise<unknown>;
  onRestore: (id: string) => Promise<void>;
}) {
  useEffect(() => {
    void onLoad();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="space-y-3">
      <p className="text-[12px] leading-7 text-ink-2">
        تُحفظ نسخ تلقائية عند التعديل. يمكنك استرجاع أي نسخة سابقة — الحفاظ على
        النسخ محدود بعدد محدد من النسخ لكل صفحة.
      </p>

      {versions.length === 0 ? (
        <div className="border border-dashed border-rule p-6 text-center">
          <Icon name="clock" size={22} className="mx-auto text-ink-3" />
          <p className="mt-3 text-[12.5px] text-ink-3">
            لا توجد نسخ محفوظة بعد. احفظ الصفحة أولًا.
          </p>
        </div>
      ) : (
        versions.map((v) => (
          <div
            key={v.id}
            className="flex items-center justify-between gap-3 border border-rule p-3"
          >
            <div>
              <p className="text-[13px] font-semibold">{v.label ?? "نسخة"}</p>
              <p className="num mt-1 text-[11px] text-ink-3" dir="ltr">
                {new Date(v.createdAt).toLocaleString("ar-EG")}
              </p>
            </div>
            <button
              onClick={() => void onRestore(v.id)}
              className="btn btn-ghost !px-3 !py-1.5 text-[12px]"
            >
              استعادة
            </button>
          </div>
        ))
      )}
    </div>
  );
}

export { designSchema };
