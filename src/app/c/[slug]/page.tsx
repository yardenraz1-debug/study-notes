import { TraceLab } from "@/components/TraceLab";
import { ControlLab } from "@/components/ControlLab";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Chip, Ring, TopBar, btn, card, formatDate } from "@/components/ui";
import { SetupNeeded } from "@/components/SetupNeeded";
import { CopyButton } from "@/components/CopyButton";
import { courseMastery, getCourse, latestSheet, listSessions, questionCounts, recentAttempts, weakConcepts } from "@/lib/server/study";
import { kindLabel, type Session } from "@/lib/types";
import { scoreTone } from "@/lib/quiz";

export const dynamic = "force-dynamic";

export default async function CoursePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  let data;
  try {
    const course = await getCourse(slug);
    if (!course) notFound();
    const [sessions, sheet, counts, weak, attempts, level] = await Promise.all([
      listSessions(course.id),
      latestSheet(course.id),
      questionCounts(course.id),
      weakConcepts(course.id),
      recentAttempts(course.id),
      courseMastery(course.id),
    ]);
    data = { course, sessions, sheet, counts, weak, attempts, level };
  } catch (e) {
    if ((e as { digest?: string })?.digest?.startsWith("NEXT_")) throw e;
    return (
      <main>
        <TopBar back="/" title="קורס" />
        <SetupNeeded error={e} />
      </main>
    );
  }
  const { course, sessions, sheet, counts, weak, attempts, level } = data;
  const groups: [string, Session[]][] = [
    ["הרצאות", sessions.filter((s) => s.kind === "lecture")],
    ["תרגולים", sessions.filter((s) => s.kind === "recitation")],
  ];

  return (
    <main className="course-page">
      <TopBar back="/" title={course.name_he} />
      <div className={`${card} rise mt-1 flex items-center gap-4 p-4`}>
        <div className="min-w-0 flex-1">
          <div className="text-[13px] text-muted">{[course.name_en, course.lecturer && `מרצה: ${course.lecturer}`, course.ta && `מתרגל: ${course.ta}`].filter(Boolean).join(" · ")}</div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <Chip>{sessions.length} מפגשים</Chip>
            <Chip color="var(--c-formula)">{counts.mcq + counts.open} שאלות</Chip>
            {level && <Chip color="var(--good)">{`${level.tested}/${level.total} נושאים נבדקו`}</Chip>}
          </div>
          {attempts.length > 0 && (
            <div className="mt-3 flex flex-wrap items-end gap-1" aria-label="מבחנים אחרונים">
              {[...attempts].reverse().map((a, k) => {
                const p = Math.round(Number(a.score) * 100);
                const tone = scoreTone(p);
                return (
                  <span key={k} className="flex flex-col items-center gap-0.5">
                    <span
                      className="w-5 rounded-t"
                      style={{ height: `${Math.max(4, p * 0.32)}px`, background: tone === "good" ? "var(--good)" : tone === "mid" ? "var(--c-concept)" : "var(--c-important)" }}
                    />
                    <span className="text-[10px] text-muted">{p}</span>
                  </span>
                );
              })}
              <span className="ms-1 text-[11px] text-muted">מבחנים אחרונים</span>
            </div>
          )}
        </div>
        {level ? <Ring percent={level.percent} tone={scoreTone(level.percent)} size={84} stroke={8} sub="שליטה" /> : <span className="text-sm text-muted">עדיין לא נבחנת</span>}
      </div>

      {slug === "mashov" ? <ControlLab /> : <TraceLab slug={slug} />}
      <div className="mt-3 grid grid-cols-2 gap-3">
        <Link href={`/c/${course.slug}/sheet`} className={`${card} lift rise flex flex-col p-4 active:bg-accent-soft`}>
          <span className="flex h-10 w-10 items-center justify-center rounded-xl text-xl text-white" style={{ background: "var(--c-formula)" }}>
            ☰
          </span>
          <span className="mt-2 text-lg font-bold text-accent">דף הסיכום</span>
          <span className="text-[13px] text-muted">{sheet ? `${sheet.content.sections.length} פרקים · גרסה ${sheet.version}` : "עוד אין"}</span>
          {sheet && <span className="text-[12px] text-muted">עודכן {formatDate(sheet.created_at)}</span>}
        </Link>
        <Link
          href={counts.mcq + counts.open > 0 ? `/c/${course.slug}/test` : `/c/${course.slug}`}
          className="lift rise flex flex-col rounded-2xl p-4 text-white"
          style={{ background: "linear-gradient(135deg, var(--c-intuition), #1f5f43)" }}
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/20 text-xl">✎</span>
          <span className="mt-2 text-lg font-bold">מבחן חזרה</span>
          <span className="text-[13px] opacity-90">{Math.min(10, counts.mcq + counts.open)} שאלות</span>
          <span className="text-[12px] opacity-80">{counts.mcq} אמריקאיות · {counts.open} פתוחות</span>
        </Link>
      </div>

      <div className={weak.length ? `${card} mt-3 p-4` : "hidden"}>
        {weak.length > 0 && (
          <div>
            <div className="text-[15px] font-bold" style={{ color: "var(--c-important)" }}>
              נושאים חלשים ({weak.length})
            </div>
            <ul className="mt-1 space-y-1 text-[14px]">
              {weak.slice(0, 6).map((w) => (
                <li key={w.key} className="flex items-center gap-2">
                  <span className="h-1.5 w-12 shrink-0 overflow-hidden rounded-full bg-accent-soft">
                    <span className="block h-full" style={{ width: `${Math.round(w.strength * 100)}%`, background: "var(--c-important)" }} />
                  </span>
                  <Link href={`/c/${course.slug}/sheet?q=${encodeURIComponent(w.title)}`} className="truncate underline">
                    {w.title}
                  </Link>
                </li>
              ))}
            </ul>
            <p className="mt-1 text-[12.5px] text-muted">מבחן החזרה שואל עליהם יותר.</p>
          </div>
        )}
      </div>

      {groups.map(([label, list]) =>
        list.length ? (
          <section key={label} className="mt-6">
            <h2 className="mb-2 text-[15px] font-semibold text-muted">{label}</h2>
            <ul className="space-y-2">
              {list.map((s) => (
                <li key={s.id}>
                  <Link href={`/s/${s.id}`} className={`${card} lift flex items-center gap-3 p-3 active:bg-accent-soft`}>
                    <span
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-lg font-bold text-white"
                      style={{ background: s.kind === "lecture" ? "var(--c-formula)" : "var(--c-intuition)" }}
                    >
                      {s.number}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold leading-relaxed" dir="auto">
                        {s.title}
                      </span>
                      <span className="block text-[13px] text-muted">
                        {kindLabel(s.kind)} {s.number}
                        {s.session_date ? ` · ${formatDate(s.session_date)}` : ""}
                      </span>
                    </span>
                    <span className="text-muted">‹</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : null,
      )}

      <section className="mt-8">
        <h2 className="mb-1 text-[15px] font-semibold text-muted">הוספת מפגש עם Gemini</h2>
        <p className="mb-3 text-[14px] text-muted">מעתיק את דף הסיכום הנוכחי ואת הנושאים החלשים, להדבקה ב-Gem לפני הסיכומים החדשים.</p>
        <CopyButton label="העתק הקשר ל-AI" url={`/api/context/${course.slug}`} className={`${btn.soft} w-full`} />
      </section>
    </main>
  );
}
