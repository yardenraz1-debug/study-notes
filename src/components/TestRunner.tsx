"use client";

// Runs a test one question at a time. Multiple choice: one tap, then the right answer and the
// explanation. Open question: think first, then "show answer", then mark yourself.
// At the end the result is saved (strength per concept) and the mistakes are listed.
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Md } from "./Md";
import { Ring, btn, card } from "./ui";
import { explainOrder, optionOrder, percent, scoreTone, seeded, type Answer, type Question } from "@/lib/quiz";

type Concepts = Record<string, { title: string; topic: string }>;

const GOOD = "var(--good)";
const BAD = "var(--c-important)";
const LETTERS = ["א", "ב", "ג", "ד", "ה", "ו"];

function verdict(p: number): string {
  return p >= 90 ? "מצוין!" : p >= 70 ? "יפה מאוד" : p >= 50 ? "בדרך הנכונה" : "שווה לחזור על החומר";
}

export function TestRunner({
  daily,
  slug,
  kind,
  title,
  questions,
  concepts,
  againHref,
}: {
  daily?: {date:string;next?:string;name?:string};
  slug: string;
  kind: "session" | "review";
  title: string;
  questions: Question[];
  concepts: Concepts;
  againHref: string;
}) {
  // Seeded by the question ids, so the server render and the phone agree (no hydration mismatch).
  // The review test already picks and orders questions randomly on the server, so this still varies.
  const orders = useMemo(() => {
    const rand = seeded(questions.map((q) => q.id).join(","));
    return questions.map((q) => (q.kind === "mcq" && q.options ? optionOrder(q.options.length, rand) : []));
  }, [questions]);
  const [i, setI] = useState(0);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [chosen, setChosen] = useState<number | null>(null); // original option index
  const [revealed, setRevealed] = useState(false);
  const [saved, setSaved] = useState<"no" | "saving" | "yes" | "error">("no");

  const draftKey = daily ? "study:daily:"+slug : "";
  const deck = daily?.date + "/" + questions.map(q=>q.id).join(",");
  useEffect(()=>{
    if(!draftKey) return;
    const frame=requestAnimationFrame(()=>{
      try {
        const draft=JSON.parse(localStorage.getItem(draftKey)||"null");
        if(draft?.deck!==deck || !Array.isArray(draft.answers) || !draft.answers.length ||
          draft.answers.length>=questions.length ||
          !draft.answers.every((a:Answer,j:number)=>a.question_id===questions[j].id && typeof a.correct==="boolean")) return;
        setAnswers(draft.answers);
        setI(draft.answers.length);
      } catch { /* storage unavailable */ }
    });
    return ()=>cancelAnimationFrame(frame);
  },[deck,draftKey,questions]);

  const done = answers.length === questions.length;
  const q = questions[i];

  function answer(correct: boolean) {
    const next = [...answers, { question_id: q.id, concept_key: q.concept_key, correct }];
    setAnswers(next);
    if(draftKey && next.length<questions.length) {
      try {localStorage.setItem(draftKey,JSON.stringify({deck,answers:next}));} catch { /* optional */ }
    }
    if (next.length === questions.length) save(next);
  }

  function next() {
    setI(i + 1);
    window.scrollTo({top:0,behavior:"instant"});
    setChosen(null);
    setRevealed(false);
  }

  async function save(all: Answer[]) {
    setSaved("saving");
    try {
      const res = await fetch("/api/attempt", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ slug, kind, answers: all }) });
      if(res.ok && draftKey) {
        try { localStorage.removeItem(draftKey); } catch { /* optional */ }
      }
      setSaved(res.ok ? "yes" : "error");
    } catch {
      setSaved("error");
    }
  }

  if (questions.length === 0) return <p className="py-10 text-center text-muted">אין עדיין שאלות למבחן הזה</p>;

  // Results screen: after the last question was answered and "finish" pressed.
  if (done && i >= questions.length) {
    const score = percent(answers);
    const wrong = questions.filter((qq, k) => !answers[k]?.correct);
    return (
      <div className="space-y-4">
        <div className={`${card} pop flex flex-col items-center p-5 text-center`}>
          <div className="text-[15px] text-muted">{title}</div>
          <div className="mt-3">
            <Ring percent={score} tone={scoreTone(score)} size={132} stroke={11} />
          </div>
          <div className="mt-3 text-xl font-bold">{verdict(score)}</div>
          <div className="mt-1 text-[15px]">
            {answers.filter((a) => a.correct).length} מתוך {answers.length} נכונות
          </div>
          <div className="mt-3 flex gap-1" aria-hidden>
            {answers.map((a, k) => (
              <span key={k} className="h-2 w-5 rounded-full" style={{ background: a.correct ? GOOD : BAD }} />
            ))}
          </div>
          <div className="mt-2 text-[13px] text-muted">
            {saved === "saving" ? "שומר..." : saved === "yes" ? "נשמר. הנושאים החלשים מתעדכנים." : saved === "error" ? "השמירה נכשלה (התוצאה לא נספרה)" : ""}
          </div>
        </div>

        {saved==="error" && <button className={btn.primary} onClick={()=>save(answers)}>ניסיון שמירה נוסף</button>}
        {daily && saved==="yes" && <div className="space-y-2">
          {daily.next && <a className={btn.primary+" w-full"} href={`/c/${daily.next}/test?daily=1`}>המשך לקורס הבא · {daily.name} ←</a>}
          <a className={btn.ghost+" w-full"} href="/">לחזרה היומית שלי</a>
        </div>}

        {wrong.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-lg font-bold text-accent">מה לחזור עליו ({wrong.length})</h2>
            {wrong.map((qq) => {
              const c = qq.concept_key ? concepts[qq.concept_key] : undefined;
              return (
                <details key={qq.id} className={`${card} p-4`}>
                  <summary className="font-medium">
                    <Md>{qq.question_md}</Md>
                  </summary>
                  <div className="mt-3 space-y-2 border-t border-line pt-3">
                    {qq.kind === "mcq" && qq.options && qq.correct_index !== null ? (
                      <div>
                        <span className="font-semibold" style={{ color: GOOD }}>
                          התשובה הנכונה:{" "}
                        </span>
                        <Md className="inline-block">{qq.options[qq.correct_index]}</Md>
                      </div>
                    ) : null}
                    {qq.kind === "open" && qq.answer_md ? <Md>{qq.answer_md}</Md> : null}
                    {qq.explanation_md ? <Md className="text-[15px]">{explainOrder(qq.explanation_md,orders[questions.indexOf(qq)])}</Md> : null}
                    {c && (
                      <Link href={`/c/${slug}/sheet?q=${encodeURIComponent(c.title)}`} className="inline-block text-[14px] text-accent underline">
                        בדף הסיכום: {c.title}
                      </Link>
                    )}
                  </div>
                </details>
              );
            })}
          </section>
        )}

        <div className="flex gap-2">
          <a href={againHref} className={`${btn.primary} flex-1`}>
            {kind === "review" ? "מבחן חזרה נוסף" : "שוב"}
          </a>
          <Link href={`/c/${slug}`} className={`${btn.ghost} flex-1`}>
            לקורס
          </Link>
        </div>
      </div>
    );
  }

  const answered = answers.length > i;
  const isLast = i === questions.length - 1;
  const order = orders[i];

  return (
    <div className="space-y-4">
      <div>
        <div className="flex justify-between text-[14px] text-muted">
          <span>
            {daily && "חזרה יומית · "}שאלה {i + 1} מתוך {questions.length}
          </span>
          <span>{q.kind === "mcq" ? "אמריקאית" : "פתוחה"}</span>
        </div>
        <div className="mt-2 flex gap-1" aria-hidden>
          {questions.map((_, k) => {
            const a = answers[k];
            return (
              <span
                key={k}
                className="h-1.5 flex-1 rounded-full transition-colors"
                style={{ background: a ? (a.correct ? GOOD : BAD) : k === i ? "var(--accent)" : "var(--accent-soft)" }}
              />
            );
          })}
        </div>
      </div>

      <div key={`q${i}`} className={`${card} rise p-4`}>
        <Md>{q.question_md}</Md>
      </div>

      {q.kind === "mcq" && q.options && q.correct_index !== null ? (
        <div key={`o${i}`} className="rise space-y-2">
          {order.map((orig, pos) => {
            const isRight = orig === q.correct_index;
            const isChosen = orig === chosen;
            const style =
              chosen === null
                ? {}
                : isRight
                  ? { boxShadow: `inset 0 0 0 2px ${GOOD}`, background: `color-mix(in srgb, ${GOOD} 10%, var(--card))` }
                  : isChosen
                    ? { boxShadow: `inset 0 0 0 2px ${BAD}`, background: `color-mix(in srgb, ${BAD} 10%, var(--card))` }
                    : { opacity: 0.6 };
            return (
              <button
                key={orig}
                type="button"
                disabled={chosen !== null}
                onClick={() => {
                  setChosen(orig);
                  answer(isRight);
                }}
                className={`${card} flex w-full items-start gap-3 p-3 text-start transition active:scale-[0.99] active:bg-accent-soft ${isChosen ? "pop" : ""}`}
                style={style}
              >
                <span
                  className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[14px] font-bold"
                  style={
                    chosen !== null && (isRight || isChosen)
                      ? { background: isRight ? GOOD : BAD, color: "#fff" }
                      : { background: "var(--accent-soft)", color: "var(--accent)" }
                  }
                >
                  {chosen !== null && isRight ? "✓" : chosen !== null && isChosen ? "✗" : LETTERS[pos]}
                </span>
                <Md className="min-w-0 flex-1">{q.options![orig]}</Md>
              </button>
            );
          })}
          {chosen !== null && (
            <div className={`${card} rise p-4`} style={{ borderInlineStart: `4px solid ${chosen === q.correct_index ? GOOD : BAD}` }}>
              <div className="mb-1 font-bold" style={{ color: chosen === q.correct_index ? GOOD : BAD }}>
                {chosen === q.correct_index ? "נכון!" : "לא נכון"}
              </div>
              {q.explanation_md && <Md className="text-[15px]">{explainOrder(q.explanation_md,order)}</Md>}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {!revealed ? (
            <>
              <p className="text-[15px] text-muted">חשוב על התשובה (אפשר על דף), ורק אז תציג אותה.</p>
              <button type="button" className={`${btn.primary} w-full`} onClick={() => setRevealed(true)}>
                הצג תשובה
              </button>
            </>
          ) : (
            <>
              <section className="sbox" data-kind="example">
                <div className="sbox-title">פתרון</div>
                <div className="sbox-body">
                  <Md>{q.answer_md ?? ""}</Md>
                </div>
              </section>
              {!answered && (
                <div className="flex gap-2">
                  <button type="button" className={`${btn.primary} flex-1`} style={{ background: GOOD }} onClick={() => answer(true)}>
                    הבנתי ✓
                  </button>
                  <button type="button" className={`${btn.primary} flex-1`} style={{ background: BAD }} onClick={() => answer(false)}>
                    פספסתי ✗
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {answered && (
        <button type="button" className={`${btn.primary} w-full`} onClick={next}>
          {isLast ? "לתוצאות" : "לשאלה הבאה"}
        </button>
      )}
    </div>
  );
}
