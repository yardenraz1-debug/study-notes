import { Reader } from "@/components/Reader";
import { notFound } from "next/navigation";
import Link from "next/link";
import { TopBar, btn, card, formatDate } from "@/components/ui";
import { SetupNeeded } from "@/components/SetupNeeded";
import { Box } from "@/components/Box";
import { Md } from "@/components/Md";
import { getSession } from "@/lib/server/study";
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
      {concepts.length > 0 && (
        <details className="fold mb-4" open={!s.transcript_md}>
          <summary>מושגים מרכזיים ({concepts.length})</summary>
          <div className="space-y-3">
            {concepts.map((c) => <Box key={c.key} kind={c.box_type} title={c.title} md={c.body_md} />)}
          </div>
        </details>
      )}
      {s.transcript_md && (
        <Reader key={s.id}>
          <Md>{s.transcript_md}</Md>
        </Reader>
      )}
      {questions > 0 && s.transcript_md && (
        <Link href={`/c/${course.slug}/test?s=${s.id}`} className={`${btn.primary} mt-4 w-full`}>לתרגול השאלות</Link>
      )}
      {!!s.source_files?.length && <p className="mt-4 break-words text-sm text-muted" dir="ltr">{s.source_files.join(", ")}</p>}
    </main>
  );
}
