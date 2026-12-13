"use client";

// The course cheat sheet: legend, contents, glossary, refresher, then one section per topic.
// Filter by lecture / recitation, search, open or close sections, and (edit mode) fix any block by hand.
import { useRouter } from "next/navigation";
import { useMemo, useState, type ReactNode } from "react";
import { Box, Legend } from "./Box";
import { WidgetFrame } from "./WidgetFrame";
import { Md } from "./Md";
import { BidiText } from "./BidiText";
import { btn, field } from "./ui";
import { BOX_META, type Sheet, type SheetBlock, type Tag } from "@/lib/types";
import type { BlockRef } from "@/lib/sheetEdit";

type Filter = "all" | Tag;

function sessionLabel(s?: string): string | undefined {
  if (!s) return undefined;
  const m = s.match(/^(lecture|recitation)-(\d+)$/);
  if (!m) return s;
  return `${m[1] === "lecture" ? "הרצאה" : "תרגול"} ${m[2]}`;
}

function matches(b: SheetBlock, q: string, filter: Filter): boolean {
  if (b.type === "box" && filter !== "all" && b.tag && b.tag !== filter) return false;
  if (!q) return true;
  if (b.type === "widget" && filter !== "all" && b.tag && b.tag !== filter) return false;
  const text = b.type === "box" ? `${b.title}\n${b.md}` : b.type === "widget" ? `${b.title}\n${b.hint ?? ""}` : b.md;
  return text.toLowerCase().includes(q);
}

/** Inline editor for one block: the title (boxes only) and its markdown text. */
function BlockEditor({ block, onSave, onCancel }: { block: SheetBlock; onSave: (title: string | undefined, md: string) => Promise<void>; onCancel: () => void }) {
  const [title, setTitle] = useState(block.type === "prose" ? "" : block.title);
  const [md, setMd] = useState(block.type === "widget" ? block.html : block.md);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const color = block.type === "box" ? BOX_META[block.box_type]?.color : block.type === "widget" ? "var(--c-widget)" : "var(--muted)";
  return (
    <div className="space-y-2 rounded-xl bg-card p-3 ring-2" style={{ ["--tw-ring-color" as string]: color }}>
      {block.type === "box" && (
        <div className="text-[13px] font-semibold" style={{ color }}>
          {BOX_META[block.box_type]?.label}
        </div>
      )}
      {block.type === "widget" && (
        <div className="text-[13px] font-semibold" style={{ color }}>
          ▶ אינטראקטיבי (HTML)
        </div>
      )}
      {block.type !== "prose" && <input className={field} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="כותרת" />}
      <textarea className={`${field} min-h-56 font-mono text-[13.5px] leading-relaxed`} dir={block.type === "widget" ? "ltr" : "auto"} value={md} onChange={(e) => setMd(e.target.value)} />
      <p className="text-[12.5px] text-muted">
        {block.type === "widget" ? "HTML עם JavaScript, בלי קבצים מבחוץ. נשמר כגרסה חדשה, אפשר לשחזר." : "Markdown: **מודגש**, `קוד`, ```בלוק קוד```, טבלאות עם |, ומתמטיקה בין $$...$$."}
      </p>
      {error && <p className="text-[14px]" style={{ color: "var(--c-important)" }}>{error}</p>}
      <div className="flex gap-2">
        <button
          type="button"
          className={`${btn.primary} flex-1`}
          disabled={busy || !md.trim()}
          onClick={async () => {
            setBusy(true);
            setError(null);
            try {
              await onSave(block.type === "prose" ? undefined : title, md);
            } catch (e) {
              setError((e as Error).message);
              setBusy(false);
            }
          }}
        >
          {busy ? "שומר..." : "שמור"}
        </button>
        <button type="button" className={btn.ghost} onClick={onCancel} disabled={busy}>
          ביטול
        </button>
      </div>
    </div>
  );
}

export function SheetView({
  sheet,
  sessionLinks,
  slug,
  version,
  editable = false,
  toolbar,
  initialQuery = "",
}: {
  sheet: Sheet;
  sessionLinks: Record<string, string>;
  slug?: string;
  version?: number;
  editable?: boolean;
  toolbar?: ReactNode;
  initialQuery?: string;
}) {
  const router = useRouter();
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState(initialQuery);
  const [editMode, setEditMode] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const q = query.trim().toLowerCase();

  const sections = useMemo(
    () =>
      sheet.sections.map((s, i) => {
        // Number concept / formula / example boxes within each section, each type separately (2.1, 2.2...).
        const counters: Record<string, number> = {};
        const blocks = s.blocks.map((b, idx) => {
          if (b.type !== "box" || !BOX_META[b.box_type]?.numbered) return { b, idx, num: undefined };
          counters[b.box_type] = (counters[b.box_type] ?? 0) + 1;
          return { b, idx, num: `${i + 1}.${counters[b.box_type]}` };
        });
        return { ...s, si: i, n: i + 1, blocks: blocks.filter(({ b }) => matches(b, q, filter)) };
      }),
    [sheet, q, filter],
  );
  const shown = sections.filter((s) => s.blocks.some(({ b }) => b.type !== "prose") || (!q && filter === "all"));
  const filtering = !!q || filter !== "all";

  async function save(ref: BlockRef, title: string | undefined, md: string) {
    const res = await fetch(`/api/sheet/${slug}/edit`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ baseVersion: version, ...ref, title, md }),
    });
    const a = await res.json();
    if (!res.ok) throw new Error(a.error ?? "השמירה נכשלה");
    setEditing(null);
    router.refresh();
  }

  const renderBlock = (b: SheetBlock, ref: BlockRef, num?: string) => {
    const key = `${ref.section}:${ref.block}`;
    if (editing === key) return <BlockEditor key={key} block={b} onSave={(t, md) => save(ref, t, md)} onCancel={() => setEditing(null)} />;
    const src = (s?: string, edited?: boolean) =>
      s ? { label: `${sessionLabel(s)}${edited ? " · נערך ידנית" : ""}`, href: sessionLinks[s] } : edited ? { label: "נערך ידנית" } : undefined;
    const content =
      b.type === "prose" ? (
        <Md>{b.md}</Md>
      ) : b.type === "widget" ? (
        <WidgetFrame title={b.title} html={b.html} hint={b.hint} source={src(b.session, b.hand_edited)} />
      ) : (
        <Box
          kind={b.box_type}
          title={b.title}
          md={b.md}
          number={num}
          source={src(b.session, b.hand_edited)}
        />
      );
    if (!editMode) return <div key={key}>{content}</div>;
    return (
      <div key={key} className="relative">
        {content}
        <button
          type="button"
          onClick={() => setEditing(key)}
          aria-label="עריכה"
          className="absolute -top-2 left-2 flex h-9 w-9 items-center justify-center rounded-full bg-card text-[17px] shadow ring-1 ring-line active:bg-accent-soft"
        >
          ✎
        </button>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {toolbar}
      {editable && slug && (
        <button type="button" onClick={() => { setEditMode((m) => !m); setEditing(null); }} className={`${editMode ? btn.primary : btn.soft} w-full !py-2.5`}>
          {editMode ? "סיום עריכה" : "עריכת הדף"}
        </button>
      )}
      {editMode && <p className="text-[14px] text-muted">לחץ על ✎ ליד קופסה או פסקה. כל שמירה היא גרסה חדשה, ו-Claude ו-Gemini ישאירו את מה שערכת.</p>}

      <div className="flex rounded-2xl bg-accent-soft p-1 text-[15px]">
        {(
          [
            ["all", "הכל"],
            ["lecture", "הרצאות"],
            ["recitation", "תרגולים"],
          ] as [Filter, string][]
        ).map(([v, label]) => (
          <button
            key={v}
            type="button"
            onClick={() => setFilter(v)}
            className={`flex-1 rounded-xl py-2.5 font-medium transition ${filter === v ? "bg-card shadow-sm" : "text-muted"}`}
          >
            {label}
          </button>
        ))}
      </div>
      <input className={field} placeholder="חיפוש בדף הסיכום" value={query} onChange={(e) => setQuery(e.target.value)} type="search" />

      {!filtering && (
        <>
          <nav className="rounded-xl bg-card p-3 ring-1 ring-line">
            <div className="mb-1 text-sm font-semibold text-muted">תוכן עניינים</div>
            <ol className="space-y-1.5 text-[15px]">
              {sheet.glossary?.length ? (
                <li>
                  <a href="#glossary" className="text-accent">
                    מילון מושגים
                  </a>
                </li>
              ) : null}
              {sheet.refresher?.length ? (
                <li>
                  <a href="#refresher" className="text-accent">
                    תזכורת: יסודות
                  </a>
                </li>
              ) : null}
              {sheet.sections.map((s, i) => {
                const widgets = s.blocks.filter((b) => b.type === "widget").length;
                return (
                  <li key={i}>
                    <a href={`#sec-${i + 1}`} className="flex items-center gap-2 rounded-lg py-0.5 text-accent active:bg-accent-soft">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent-soft text-[12px] font-bold">{i + 1}</span>
                      <span className="min-w-0 flex-1"><BidiText text={s.title_he} /></span>
                      {widgets > 0 && (
                        <span className="shrink-0 rounded-full px-2 text-[11.5px] text-white" style={{ background: "var(--c-widget)" }} title="יש כאן בלוק אינטראקטיבי">
                          ▶ {widgets}
                        </span>
                      )}
                    </a>
                  </li>
                );
              })}
            </ol>
          </nav>
          <Legend />
          {sheet.glossary?.length ? (
            <details id="glossary" className="rounded-xl bg-card p-3 ring-1 ring-line">
              <summary className="font-semibold text-accent">מילון מושגים ({sheet.glossary.length})</summary>
              <dl className="mt-2 space-y-2 text-[15px]">
                {sheet.glossary.map((g, i) => (
                  <div key={i}>
                    <dt className="inline font-bold" style={{ color: "var(--c-concept)" }}>
                      {g.he}
                    </dt>
                    <dd className="inline"> - {g.def}</dd>
                  </div>
                ))}
              </dl>
            </details>
          ) : null}
          {sheet.refresher?.length ? (
            <section id="refresher" className="space-y-3">
              <h2 className="text-lg font-bold text-accent">תזכורת: יסודות</h2>
              {sheet.refresher.map((b, i) => renderBlock(b, { section: -1, block: i }))}
            </section>
          ) : null}
        </>
      )}

      {shown.length === 0 && <p className="py-8 text-center text-muted">לא נמצא דבר בסינון הזה</p>}
      {shown.map((s) => (
        <details key={s.n} id={`sec-${s.n}`} open className="group scroll-mt-16">
          <summary className="flex items-center gap-2 border-b-2 border-accent/30 py-2 text-lg font-bold text-accent">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-accent text-[14px] text-background">{s.n}</span>
            <span className="flex-1"><BidiText text={s.title_he} /></span>
            <span className="text-sm font-normal text-muted transition group-open:rotate-90">‹</span>
          </summary>
          <div className="mt-3 space-y-3">{s.blocks.map(({ b, idx, num }) => renderBlock(b, { section: s.si, block: idx }, num))}</div>
        </details>
      ))}
      {!filtering && (
        <a
          href="#"
          aria-label="לראש הדף"
          className="fixed bottom-5 left-5 z-30 flex h-12 w-12 items-center justify-center rounded-full bg-accent text-xl text-background shadow-lg active:scale-95"
        >
          ↑
        </a>
      )}
    </div>
  );
}
