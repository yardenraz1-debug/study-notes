import { Reader } from "@/components/Reader";
import { notFound } from "next/navigation";
import Link from "next/link";
import { TopBar, btn, card, formatDate } from "@/components/ui";
import { SetupNeeded } from "@/components/SetupNeeded";
import { Box } from "@/components/Box";
import { Md } from "@/components/Md";
import { latestSheet, sessionQuestions, getSession } from "@/lib/server/study";
import { listFiles } from "@/lib/server/files";
import { kindLabel } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function SessionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let data;
  try {
    data = await getSession(id);
    if (!data) notFound();
  } catch (e) {
    if ((e as { digest?: string })?.digest?.startsWith("NEXT_")) throw e;
    return (
      <main>
        <TopBar back="/" title="מפגש" />
        <SetupNeeded error={e} />
      </main>
    );
  }
  const { session: s, course, concepts, questions } = data;
  const [sheet, pool, files] = await Promise.all([
    latestSheet(course.id).catch(() => null),
    sessionQuestions(s.id).catch(() => []),
    listFiles(s.id).catch(() => []),
  ]);
  const labs = (sheet?.content.sections ?? []).flatMap(section => section.blocks)
    .filter(b => b.type === "widget")
    .filter(b => b.session === s.kind + "-" + s.number);
  const items = pool.filter(q => q.kind === "mcq" && q.options && q.options.length >= 2 &&
    q.correct_index !== null && q.correct_index >= 0 && q.correct_index < q.options.length);
  const text = s.transcript_md || "";
  const body = labs.length ? text.replace(/^\[תרגול אינטראקטיבי[^\n]*\]\(\/c\/[^\n]+\)\s*/, "") : text;
  return (
    <main className="lesson">
      <TopBar back={`/c/${course.slug}`} title={`${kindLabel(s.kind)} ${s.number}`} />
      <h1 className="text-xl font-bold text-accent" dir="auto">
        {s.title}
      </h1>
      <p className="mt-1 text-[14px] text-muted">
        {course.name_he}
        {s.session_date ? ` · ${formatDate(s.session_date)}` : ""} · {questions} שאלות
      </p>

      {s.summary && (
        <div className={`${card} mt-4 p-4`}>
          <Md>{s.summary}</Md>
        </div>
      )}

      <div className="book-actions my-4">
        <Link href={`/c/${course.slug}/sheet`}>דף הסיכום</Link>
        {questions > 0 && <Link href={`/c/${course.slug}/test?s=${s.id}`}>מבחן על המפגש</Link>}
      </div>
      {files.length > 0 && (
        <nav className="pdf-links" aria-label="קבצי המקור">
          {files.map((f) => (
            <Link key={f.id} href={`/s/${s.id}/pdf/${f.id}`} prefetch={false}>
              <span aria-hidden="true">PDF</span>
              <div>
                <strong><bdi>{f.name.replace(/\.pdf$/i, "")}</bdi></strong>
                <small>המסמך המקורי, נפתח כאן באפליקציה</small>
              </div>
              <b aria-hidden="true">←</b>
            </Link>
          ))}
        </nav>
      )}
      {concepts.length > 0 && (
        <details className="fold mb-4" open={!s.transcript_md}>
          <summary>מושגים מרכזיים ({concepts.length})</summary>
          <div className="space-y-3">
            {concepts.map((c) => <Box key={c.key} kind={c.box_type} title={c.title} md={c.body_md} />)}
          </div>
        </details>
      )}
      {s.transcript_md && (
        <Reader key={s.id} feedbackCourse={course.slug === "mashov"} practice={{ id:s.id, labs, items }}>
          <Md>{body}</Md>
        </Reader>
      )}
      {questions > 0 && s.transcript_md && (
        <Link href={`/c/${course.slug}/test?s=${s.id}`} className={`${btn.primary} mt-4 w-full`}>לתרגול השאלות</Link>
      )}
      {!!s.source_files?.length && <p className="mt-4 break-words text-sm text-muted" dir="ltr">{s.source_files.join(", ")}</p>}
    </main>
  );
}
