import { DailyProgress } from "@/components/DailyProgress";
import Link from "next/link";
import { Ring, TopBar } from "@/components/ui";
import { SetupNeeded } from "@/components/SetupNeeded";
import { listCourses, dailyPlan, type CourseCard } from "@/lib/server/study";
import { scoreTone } from "@/lib/quiz";
import { kindLabel } from "@/lib/types";

export const dynamic = "force-dynamic";

function greeting(): string {
  const h = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hourCycle: "h23", timeZone: "Asia/Jerusalem" }).format(new Date()));
  return h < 5 ? "לילה טוב" : h < 12 ? "בוקר טוב" : h < 17 ? "צהריים טובים" : h < 21 ? "ערב טוב" : "לילה טוב";
}

export default async function Home() {
  let courses: CourseCard[] = [];
  let plan: Awaited<ReturnType<typeof dailyPlan>> = [];
  let error: unknown = null;
  try {
    [courses, plan] = await Promise.all([listCourses(), dailyPlan()]);
  } catch (e) {
    error = e;
  }
  const left = plan.filter(c=>c.score===null);
  const today = new Intl.DateTimeFormat("he-IL", { weekday: "long", day: "numeric", month: "long", timeZone: "Asia/Jerusalem" }).format(new Date());

  return (
    <main className="desk">
      <TopBar title={<span className="wordmark"><span aria-hidden="true" className="book-mark" />סיכומים</span>}>
        <Link href="/import" className="import-note">＋ ייבוא סיכום</Link>
        <Link href="/settings" aria-label="הגדרות" className="settings-link">⚙</Link>
      </TopBar>
      {error ? <SetupNeeded error={error} /> : (
        <>
          <div className="welcome">
            <div className="text-sm text-muted">{today}</div>
            <h1>{greeting()}, ירדן</h1>
          </div>
          {plan.length>0 && <section className="day-set">
            <header><h2>{left.length ? "החזרה היומית שלי" : "כל הקורסים הושלמו היום ✓"}</h2>
              <span>{plan.length-left.length} מתוך {plan.length} קורסים</span></header>
            <div>{plan.map(c=><a key={c.id} data-done={c.score!==null}
              href={c.score===null ? `/c/${c.slug}/test?daily=1` : `/c/${c.slug}`}>
              <b>{c.name_he}</b>
              <DailyProgress slug={c.slug} ids={c.ids} date={c.date} score={c.score} />
            </a>)}</div>
          </section>}
          <h2 className="library-heading">הקורסים שלי</h2>
          {!courses.length && <Link className="underline" href="/import">ייבוא הסיכום הראשון</Link>}
          <ul className="library-grid">
            {courses.map((c) => (
              <li key={c.id} className="course-book" data-course={c.slug}>
                <Link className="book-top" href={`/c/${c.slug}`}>
                  <div className="flex-1 min-w-0">
                    <h3>{c.name_he}</h3>
                    <p>{c.sessions === 1 ? "מפגש אחד" : `${c.sessions} מפגשים`} · {c.questions} שאלות</p>
                  </div>
                  <span aria-hidden="true" className="text-2xl">←</span>
                </Link>
                <div className="book-progress">
                  {c.mastery ? <Ring percent={c.mastery.percent} tone={scoreTone(c.mastery.percent)} size={54} sub="שליטה" /> : null}
                  <div>
                    {c.lastScore !== null ? <span>מבחן אחרון <bdi>{c.lastScore}%</bdi></span> : "עדיין לא נבחנת"}
                    {c.weak > 0 && <p>{c.weak} נושאים לחיזוק</p>}
                  </div>
                </div>
                {c.last && (
                  <Link className="last-note" href={`/s/${c.last.id}`}>
                    <span>מפגש אחרון · {kindLabel(c.last.kind)} {c.last.number}</span>
                    <bdi>{c.last.title}</bdi>
                  </Link>
                )}
                <div className="book-actions">
                  <Link href={`/c/${c.slug}/sheet`}>דף הסיכום</Link>
                  {c.questions > 0 && <Link href={`/c/${c.slug}/test`}>מבחן חזרה</Link>}
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </main>
  );
}
