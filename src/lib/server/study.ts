// All reads and writes of the study schema. The AI writes most data; the app mostly reads.
import "server-only";
import { db, must } from "./db";
import type { Concept, Course, Session, Sheet } from "../types";
import { dailyDeck, dailyScore, localDay, mastery, pickReview, WEAK, type Answer, type Question } from "../quiz";

export type CourseCard = Course & {
  sessions: number;
  questions: number;
  last: Pick<Session, "id" | "kind" | "number" | "title" | "session_date"> | null;
  mastery: ReturnType<typeof mastery>;
  weak: number;
  lastScore: number | null;
};

export async function listCourses(): Promise<CourseCard[]> {
  const courses = must(await db().from("courses").select("id, slug, name_he, name_en, lecturer, ta").order("created_at")) as Course[];
  const sessions = must(
    await db().from("sessions").select("id, course_id, kind, number, title, session_date, created_at").order("created_at", { ascending: false }),
  ) as Session[];
  const [questions, concepts, scores, attempts] = await Promise.all([
    db().from("questions").select("course_id"),
    db().from("concepts").select("course_id"),
    db().from("concept_scores").select("course_id, strength"),
    db().from("attempts").select("course_id, score").order("taken_at", { ascending: false }).limit(200),
  ]);
  const qs = must(questions) as { course_id: string }[];
  const cs = must(concepts) as { course_id: string }[];
  const ss = must(scores) as { course_id: string; strength: number }[];
  const as = must(attempts) as { course_id: string; score: number }[];
  return courses.map((c) => {
    const mine = sessions.filter((s) => s.course_id === c.id);
    const last = mine[0];
    const strengths = ss.filter((x) => x.course_id === c.id).map((x) => Number(x.strength));
    const lastAttempt = as.find((a) => a.course_id === c.id);
    return {
      ...c,
      sessions: mine.length,
      questions: qs.filter((q) => q.course_id === c.id).length,
      last: last ? { id: last.id, kind: last.kind, number: last.number, title: last.title, session_date: last.session_date } : null,
      mastery: mastery(strengths, cs.filter((x) => x.course_id === c.id).length),
      weak: strengths.filter((x) => x < WEAK).length,
      lastScore: lastAttempt ? Math.round(Number(lastAttempt.score) * 100) : null,
    };
  });
}

/** Strength of every tested concept of one course, for the course page ring. */
export async function courseMastery(courseId: string) {
  const [scores, concepts] = await Promise.all([
    db().from("concept_scores").select("strength").eq("course_id", courseId),
    db().from("concepts").select("id", { count: "exact", head: true }).eq("course_id", courseId),
  ]);
  return mastery((must(scores) as { strength: number }[]).map((x) => Number(x.strength)), concepts.count ?? 0);
}

export async function getCourse(slug: string): Promise<Course | null> {
  const rows = must(await db().from("courses").select("id, slug, name_he, name_en, lecturer, ta").eq("slug", slug).limit(1)) as Course[];
  return rows[0] ?? null;
}

export async function listSessions(courseId: string): Promise<Session[]> {
  return must(
    await db()
      .from("sessions")
      .select("id, course_id, kind, number, title, session_date, summary, made_by, rules_version, created_at")
      .eq("course_id", courseId)
      .order("kind")
      .order("number"),
  ) as Session[];
}

export async function getSession(id: string): Promise<{ session: Session; course: Course; concepts: Concept[]; questions: number } | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const rows = must(await db().from("sessions").select("*").eq("id", id).limit(1)) as Session[];
  const session = rows[0];
  if (!session) return null;
  const course = (must(await db().from("courses").select("id, slug, name_he, name_en, lecturer, ta").eq("id", session.course_id).limit(1)) as Course[])[0];
  const concepts = must(
    await db().from("concepts").select("key, topic, title, body_md, box_type, source_session, tag").eq("source_session", id).order("created_at"),
  ) as Concept[];
  const q = await db().from("questions").select("id", { count: "exact", head: true }).eq("session_id", id);
  return { session, course, concepts, questions: q.count ?? 0 };
}

export async function latestSheet(courseId: string): Promise<{ version: number; content: Sheet; created_at: string } | null> {
  const rows = must(
    await db().from("cheat_sheets").select("version, content, created_at").eq("course_id", courseId).order("version", { ascending: false }).limit(1),
  ) as { version: number; content: Sheet; created_at: string }[];
  return rows[0] ?? null;
}

export async function questionCounts(courseId: string): Promise<{ mcq: number; open: number }> {
  const rows = must(await db().from("questions").select("kind").eq("course_id", courseId)) as { kind: string }[];
  return { mcq: rows.filter((r) => r.kind === "mcq").length, open: rows.filter((r) => r.kind === "open").length };
}

export async function getRules(): Promise<{ version: number; content_md: string; updated_at: string } | null> {
  const rows = must(await db().from("rules").select("version, content_md, updated_at").eq("id", 1).limit(1)) as {
    version: number;
    content_md: string;
    updated_at: string;
  }[];
  return rows[0] ?? null;
}

/** Everything an AI needs to add the next session of a course (pasted into Gemini by Yarden). */
export async function aiContext(slug: string): Promise<string | null> {
  const course = await getCourse(slug);
  if (!course) return null;
  const [sessions, sheet, rules] = await Promise.all([listSessions(course.id), latestSheet(course.id), getRules()]);
  const concepts = must(await db().from("concepts").select("key, topic, title").eq("course_id", course.id).order("created_at")) as {
    key: string;
    topic: string;
    title: string;
  }[];
  const weak = must(
    await db().from("concept_scores").select("concept_key, strength").eq("course_id", course.id).lt("strength", 0.5).order("strength"),
  ) as { concept_key: string; strength: number }[];
  const ctx = {
    rules_version: rules?.version ?? 1,
    course: { slug: course.slug, name_he: course.name_he, name_en: course.name_en, lecturer: course.lecturer, ta: course.ta },
    sessions_already_pushed: sessions.map((s) => `${s.kind}-${s.number}: ${s.title}`),
    existing_concept_keys: concepts.map((c) => `${c.key} (${c.topic}): ${c.title}`),
    weak_concepts: weak.map((w) => w.concept_key),
    current_cheat_sheet_version: sheet?.version ?? 0,
    current_cheat_sheet: sheet?.content ?? null,
  };
  return [
    `Context for the Study Notes app, course "${course.name_he}". Follow STUDY_RULES.md (rules version ${ctx.rules_version}).`,
    "Return ONE session package as JSON and nothing else.",
    "If the new session only adds sections and glossary terms, use cheat_sheet_append; if it changes existing boxes, send the full merged cheat_sheet.",
    "",
    JSON.stringify(ctx, null, 1),
  ].join("\n");
}

export type PushResult = { course: string; session: string; concepts: number; questions: number; cheat_sheet_version: number };

export async function pushPackage(pkg: unknown): Promise<PushResult> {
  return must(await db().rpc("push_package", { pkg })) as PushResult;
}

// ---------- Cheat sheet versions (phase 3) ----------

export type SheetVersion = { version: number; made_by: string; hand_edited: boolean; created_at: string; sections: number; boxes: number };

export async function listSheetVersions(courseId: string): Promise<SheetVersion[]> {
  const rows = must(
    await db().from("cheat_sheets").select("version, made_by, hand_edited, created_at, content").eq("course_id", courseId).order("version", { ascending: false }),
  ) as { version: number; made_by: string; hand_edited: boolean; created_at: string; content: Sheet }[];
  return rows.map((r) => ({
    version: r.version,
    made_by: r.made_by,
    hand_edited: r.hand_edited,
    created_at: r.created_at,
    sections: r.content.sections?.length ?? 0,
    boxes: (r.content.sections ?? []).reduce((n, s) => n + s.blocks.filter((b) => b.type === "box").length, 0),
  }));
}

export async function getSheetVersion(courseId: string, version: number): Promise<{ version: number; content: Sheet; created_at: string } | null> {
  const rows = must(
    await db().from("cheat_sheets").select("version, content, created_at").eq("course_id", courseId).eq("version", version).limit(1),
  ) as { version: number; content: Sheet; created_at: string }[];
  return rows[0] ?? null;
}

export class SheetConflictError extends Error {}

/** Save a new version on top of `baseVersion`. Refuses if someone (an AI push) saved a newer one meanwhile. */
export async function saveSheetVersion(courseId: string, baseVersion: number, content: Sheet, madeBy: string, handEdited: boolean): Promise<number> {
  const latest = await latestSheet(courseId);
  if ((latest?.version ?? 0) !== baseVersion) throw new SheetConflictError("הדף השתנה בינתיים (כנראה נוסף מפגש חדש). רענן ונסה שוב.");
  const version = baseVersion + 1;
  const res = await db().from("cheat_sheets").insert({ course_id: courseId, version, content, made_by: madeBy, hand_edited: handEdited });
  if (res.error) {
    if (/duplicate key/i.test(res.error.message)) throw new SheetConflictError("הדף השתנה בינתיים. רענן ונסה שוב.");
    must(res);
  }
  return version;
}

// ---------- Tests (phase 4) ----------


const QUESTION_COLS = "id, session_id, concept_key, kind, in_session_test, difficulty, question_md, options, correct_index, answer_md, explanation_md";

export async function sessionQuestions(sessionId: string): Promise<Question[]> {
  return must(
    await db().from("questions").select(QUESTION_COLS).eq("session_id", sessionId).eq("in_session_test", true).order("created_at"),
  ) as Question[];
}

/** A review test: 10 questions, mostly from the 2 newest sessions, more of the weak concepts. */
export async function reviewQuestions(courseId: string, n = 10): Promise<Question[]> {
  const [questions, scores, sessions] = await Promise.all([
    db().from("questions").select(QUESTION_COLS).eq("course_id", courseId),
    db().from("concept_scores").select("concept_key, strength").eq("course_id", courseId),
    db().from("sessions").select("id, session_date, created_at").eq("course_id", courseId),
  ]);
  const qs = must(questions) as Question[];
  const strength = Object.fromEntries((must(scores) as { concept_key: string; strength: number }[]).map((s) => [s.concept_key, Number(s.strength)]));
  const newest = (must(sessions) as { id: string; session_date: string | null; created_at: string }[])
    .sort((a, b) => (b.session_date ?? b.created_at).localeCompare(a.session_date ?? a.created_at) || b.created_at.localeCompare(a.created_at))
    .slice(0, 2)
    .map((s) => s.id);
  return pickReview(qs, strength, newest, n);
}

export async function conceptTitles(courseId: string): Promise<Record<string, { title: string; topic: string }>> {
  const rows = must(await db().from("concepts").select("key, title, topic").eq("course_id", courseId)) as { key: string; title: string; topic: string }[];
  return Object.fromEntries(rows.map((r) => [r.key, { title: r.title, topic: r.topic }]));
}

export type WeakConcept = { key: string; title: string; strength: number; seen: number };

export async function weakConcepts(courseId: string): Promise<WeakConcept[]> {
  const [scores, titles] = await Promise.all([
    db().from("concept_scores").select("concept_key, strength, seen").eq("course_id", courseId).lt("strength", WEAK).order("strength"),
    conceptTitles(courseId),
  ]);
  return (must(scores) as { concept_key: string; strength: number; seen: number }[]).map((s) => ({
    key: s.concept_key,
    title: titles[s.concept_key]?.title ?? s.concept_key,
    strength: Number(s.strength),
    seen: s.seen,
  }));
}

export async function recentAttempts(courseId: string, n = 5): Promise<{ test_kind: string; score: number; taken_at: string }[]> {
  return must(
    await db().from("attempts").select("test_kind, score, taken_at").eq("course_id", courseId).order("taken_at", { ascending: false }).limit(n),
  ) as { test_kind: string; score: number; taken_at: string }[];
}

export async function recordAttempt(courseId: string, kind: "session" | "review" | "exam", answers: Answer[]): Promise<{ correct: number; total: number }> {
  return must(await db().rpc("record_attempt", { p_course: courseId, p_kind: kind, p_answers: answers })) as { correct: number; total: number };
}

/** Only today's matching deck completes a course. Keep ordinary tests independent. */
export async function dailyPlan() {
  const now = new Date();
  const date = localDay(now);
  const [courses,questions,reviews] = await Promise.all([
    db().from("courses").select("id,slug,name_he").order("created_at"),
    db().from("questions").select("course_id,id"),
    db().from("attempts").select("course_id,answers,taken_at").eq("test_kind","review")
      .gte("taken_at",new Date(now.getTime()-26*3600000).toISOString()).order("taken_at",{ascending:false}),
  ]);
  const qs = must(questions) as {course_id:string;id:string}[];
  const attempts=(must(reviews) as {course_id:string;answers:Answer[];taken_at:string}[])
    .filter(a=>localDay(new Date(a.taken_at))===date);
  return (must(courses) as Pick<Course,"id"|"slug"|"name_he">[]).map(c=>{
    const ids=dailyDeck(qs.filter(q=>q.course_id===c.id),c.id,date).map(q=>q.id);
    return {...c,date,ids,score:dailyScore(ids,attempts.filter(a=>a.course_id===c.id))};
  }).filter(c=>c.ids.length);
}

export async function dailyQuestions(courseId:string, ids:string[]) {
  if (!ids.length) return [];
  const rows=must(await db().from("questions").select(QUESTION_COLS).eq("course_id",courseId).in("id",ids)) as Question[];
  return ids.flatMap(id=>rows.filter(q=>q.id===id));
}

export async function reviewDue() {
  return (await dailyPlan()).some(c=>c.score===null);
}
