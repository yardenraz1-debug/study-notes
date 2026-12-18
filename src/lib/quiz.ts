// Test logic with no server or browser parts (tested in tests/quiz.test.ts): which questions a review
// test gets, and shuffling the answers of a multiple-choice question.

export type Question = {
  id: string;
  session_id: string | null;
  concept_key: string | null;
  kind: "mcq" | "open";
  in_session_test: boolean;
  difficulty: number;
  question_md: string;
  options: string[] | null;
  correct_index: number | null;
  answer_md: string | null;
  explanation_md: string | null;
};

export type Answer = { question_id: string; concept_key: string | null; correct: boolean };

/** Strength under this is a weak concept (shown on the course screen, asked more often). */
export const WEAK = 0.5;

/**
 * A review test: about 70% from the most recent sessions, 30% from older ones, and within each group
 * concepts with a low strength are more likely. A concept never seen counts as 0.5.
 * `recentSessions` are the ids of the newest sessions (by when they were taught).
 */
export function pickReview(
  questions: Question[],
  strength: Record<string, number>,
  recentSessions: string[],
  n = 10,
  rand: () => number = Math.random,
): Question[] {
  const recentSet = new Set(recentSessions);
  const recent = questions.filter((q) => q.session_id && recentSet.has(q.session_id));
  const older = questions.filter((q) => !q.session_id || !recentSet.has(q.session_id));
  let wantOld = older.length ? Math.round(n * 0.3) : 0;
  let wantRecent = n - wantOld;
  if (recent.length < wantRecent) {
    wantOld = Math.min(older.length, n - recent.length);
    wantRecent = recent.length;
  }
  const picked = [...weightedSample(recent, wantRecent, strength, rand), ...weightedSample(older, wantOld, strength, rand)];
  return shuffle(picked, rand);
}

/** Pick k without repeats; weight 1 + 2 x (1 - strength), so a weak concept is up to 3 times as likely. */
function weightedSample(pool: Question[], k: number, strength: Record<string, number>, rand: () => number): Question[] {
  const left = [...pool];
  const out: Question[] = [];
  while (out.length < k && left.length) {
    const w = left.map((q) => 1 + 2 * (1 - (q.concept_key && q.concept_key in strength ? strength[q.concept_key] : 0.5)));
    let r = rand() * w.reduce((a, b) => a + b, 0);
    let i = 0;
    while (i < left.length - 1 && (r -= w[i]) > 0) i++;
    out.push(left.splice(i, 1)[0]);
  }
  return out;
}

export function shuffle<T>(xs: T[], rand: () => number = Math.random): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** The display order of a question's options: a shuffled list of their original indices. */
export function optionOrder(count: number, rand: () => number = Math.random): number[] {
  return shuffle(
    Array.from({ length: count }, (_, i) => i),
    rand,
  );
}

/** Score as a whole percent. */
export function percent(answers: Answer[]): number {
  if (!answers.length) return 0;
  return Math.round((100 * answers.filter((a) => a.correct).length) / answers.length);
}

/**
 * How well a course is known, for the progress ring. Only concepts that were tested count
 * (an untested concept is unknown, not "half known"). Returns null when nothing was tested yet.
 */
export function mastery(strengths: number[], totalConcepts: number): { percent: number; tested: number; total: number } | null {
  if (strengths.length === 0) return null;
  const avg = strengths.reduce((a, b) => a + Number(b), 0) / strengths.length;
  return { percent: Math.round(avg * 100), tested: strengths.length, total: Math.max(totalConcepts, strengths.length) };
}

/** Colour band for a 0-100 score: green from 70, orange from 50, red below. */
export function scoreTone(p: number): "good" | "mid" | "bad" {
  return p >= 70 ? "good" : p >= 50 ? "mid" : "bad";
}

/**
 * A repeatable "random" generator from a text seed (mulberry32 over a string hash).
 * The test screen uses it so the server and the phone shuffle options the same way.
 */
export function seeded(seed: string): () => number {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const DAILY_SIZE = 7;
export function localDay(date = new Date()) {
  return new Intl.DateTimeFormat("sv-SE", {timeZone:"Asia/Jerusalem"}).format(date);
}

// Advance through a shuffled deck by seven each local date. Independent of DB row order.
export function dailyDeck<T extends {id:string}>(rows:T[],course:string,date:string) {
  if (!rows.length) return [];
  const pool = shuffle([...rows].sort((a,b)=>a.id.localeCompare(b.id)),seeded(course));
  const offset = Math.floor(Date.parse(date+"T00:00:00Z")/86400000)*DAILY_SIZE;
  return shuffle(Array.from({length:Math.min(DAILY_SIZE,pool.length)},(_,i)=>pool[(offset+i)%pool.length]),seeded(date+course));
}

export function dailyScore(ids:string[],attempts:{answers:Answer[]}[]) {
  if(!ids.length) return null;
  const match=attempts.find(a=>Array.isArray(a.answers) && a.answers.length===ids.length &&
    a.answers.every((v,i)=>v.question_id===ids[i]));
  return match ? match.answers.filter(v=>v.correct).length : null;
}

export function explainOrder(md: string, order: number[]) {
  if (!order.length) return md;
  // Older notes cite zero-based option indices, including grouped references.
  return md.replace(/תשוב(?:ה|ות)\s+\d+(?:(?:\s*,\s*|\s+ו[-־]?\s*)\d+)*/g,
    group => group.replace(/\d+/g, index => {
      const position = order.indexOf(Number(index));
      return position < 0 ? index : String(position + 1);
    }));
}

