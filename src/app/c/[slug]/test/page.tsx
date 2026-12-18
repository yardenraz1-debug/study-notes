import { notFound, redirect } from "next/navigation";
import { TopBar } from "@/components/ui";
import { SetupNeeded } from "@/components/SetupNeeded";
import { TestRunner } from "@/components/TestRunner";
import { dailyPlan, dailyQuestions, conceptTitles, getCourse, getSession, reviewQuestions, sessionQuestions } from "@/lib/server/study";
import { kindLabel } from "@/lib/types";

export const dynamic = "force-dynamic";

/** /c/[slug]/test = a review test (10 questions); ?s=<session id> = that session's test. */
export default async function TestPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ s?: string; daily?:string }> }) {
  const { slug } = await params;
  const { s, daily } = await searchParams;
  const isDaily = !s && daily==="1";
  let data;
  try {
    const course = await getCourse(slug);
    if (!course) notFound();
    const session = s ? await getSession(s) : null;
    if (s && (!session || session.course.id !== course.id)) notFound();
    const plan = isDaily ? await dailyPlan() : [];
    const current = plan.find(c=>c.id===course.id);
    const following = plan.find(c=>c.id!==course.id && c.score===null);
    const [questions, concepts] = await Promise.all([session ? sessionQuestions(session.session.id) : current ? dailyQuestions(course.id,current.ids) : isDaily ? [] : reviewQuestions(course.id), conceptTitles(course.id)]);
    data = { course, session, questions, concepts, current, following };
  } catch (e) {
    if ((e as { digest?: string })?.digest?.startsWith("NEXT_")) throw e;
    return (
      <main>
        <TopBar back={`/c/${slug}`} title="מבחן" />
        <SetupNeeded error={e} />
      </main>
    );
  }
  const { course, session, questions, concepts, current, following } = data;
  if(isDaily && (!current || current.score!==null)) redirect("/");
  const title = isDaily ? "חזרה יומית · "+course.name_he : session ? `מבחן: ${kindLabel(session.session.kind)} ${session.session.number}` : `מבחן חזרה: ${course.name_he}`;
  return (
    <main>
      <TopBar back={isDaily ? "/" : session ? `/s/${session.session.id}` : `/c/${course.slug}`} title={title} />
      <TestRunner
        daily={current ? {date:current.date,next:following?.slug,name:following?.name_he} : undefined}
        slug={course.slug}
        kind={session ? "session" : "review"}
        title={title}
        questions={questions}
        concepts={concepts}
        againHref={session ? `/c/${course.slug}/test?s=${session.session.id}` : `/c/${course.slug}/test`}
      />
    </main>
  );
}
