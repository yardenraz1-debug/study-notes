"use client";

import { useImperativeHandle, type Ref, useEffect, useRef, useState } from "react";
import { shuffle, type Question } from "@/lib/quiz";
import type { SheetBlock } from "@/lib/types";
import { WidgetFrame } from "./WidgetFrame";
import { Md } from "./Md";

export type Lab = Extract<SheetBlock, {type:"widget"}>;
export type Mode = "lab" | "quick";
export type PracticeData = { id: string; labs: Lab[]; items: Question[] };
type Card = { question: Question; order: number[] };

function explain(md: string, order: number[]) {
  // Older notes cite zero-based option indices, including grouped references.
  return md.replace(/תשוב(?:ה|ות)\s+\d+(?:(?:\s*,\s*|\s+ו[-־]?\s*)\d+)*/g,
    group => group.replace(/\d+/g, index => {
      const position = order.indexOf(Number(index));
      return position < 0 ? index : String(position + 1);
    }));
}

function round(items: Question[], key: string) {
  let due: string[] = [];
  try {
    const ids = JSON.parse(localStorage.getItem(key) || "[]");
    if (Array.isArray(ids)) due = ids;
  } catch { /* Storage may be disabled. */ }
  return shuffle(items).sort((a,b) => Number(due.includes(b.id))-Number(due.includes(a.id))).slice(0,3)
    .map(question => ({question, order:shuffle((question.options || []).map((_,i)=>i))}));
}

export function Practice({data, mode, change, launcher}: {
  launcher: Ref<(mode:Mode)=>void>; data: PracticeData; mode: Mode | null; change: (mode:Mode|null)=>void;
}) {
  const readingY = useRef(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const scroll = useRef<HTMLDivElement>(null);
  const feedback = useRef<HTMLDivElement>(null);
  const {labs,items,id} = data;
  const storageKey = "study:practice:v1:" + id;
  const [index,setIndex] = useState(0);
  const [cards,setCards] = useState<Card[]>([]);
  const [pos,setPos] = useState(0);
  const [answer,setAnswer] = useState<number|null>(null);
  const [missed,setMissed] = useState<Question[]>([]);
  const [reset,setReset] = useState(0);
  const [seenLab,setSeenLab] = useState(false);
  const lab = labs[index];
  const q = cards[pos]?.question;
  const selected = answer !== null;
  const correct = q && answer === q.correct_index;

  function start(pool:Question[]) {
    setCards(round(pool,storageKey));
    setPos(0);
    setMissed([]);
    setAnswer(null);
  }

  useEffect(()=>{
    const d=dialog.current;
    if(!d || !mode) return;
    if(!d.open) {
      readingY.current=window.scrollY;
      d.showModal();
    }
    const prior=document.body.style.overflow;
    document.body.style.overflow="hidden";
    return ()=>{document.body.style.overflow=prior};
  },[mode]);

  useEffect(()=>{
    if(mode==="quick" && selected && q) {
      feedback.current?.focus({preventScroll:true});
      feedback.current?.scrollIntoView({block:"nearest"});
    } else if(mode) {
      scroll.current?.scrollTo(0,0);
      scroll.current?.focus({preventScroll:true});
    }
  },[mode,selected,pos,cards,index,q]);

  function choose(n:number) {
    if(selected) return;
    setAnswer(n);
    const wrong=n!==q.correct_index;
    if(wrong) setMissed(old=>[...old,q]);
    try {
      const ids=JSON.parse(localStorage.getItem(storageKey)||"[]");
      const next=new Set<string>(Array.isArray(ids)?ids:[]);
      if(wrong) next.add(q.id);
      else next.delete(q.id);
      localStorage.setItem(storageKey, JSON.stringify([...next]));
    } catch { /* Still allow immediate retries without local storage. */ }
  }
  function open(next:Mode) {
    if(next==="lab") setSeenLab(true);
    if(next==="quick" && !cards.length) start(items);
    change(next);
  }

  useImperativeHandle(launcher,()=>open);
  return <>
    <div className="try-row">
      {lab && <button onClick={()=>open("lab")}>
        <span aria-hidden="true">▶</span><span><strong>מעבדה אינטראקטיבית</strong><small>{lab.title}</small></span>
      </button>}
      {!!items.length && <button onClick={()=>open("quick")}>
        <span aria-hidden="true">?</span><span><strong>בדיקה עצמית</strong><small>{cards.length && q ? "המשך משאלה "+(pos+1) : cards.length ? "סיכום הסבב" : Math.min(3,items.length)+" שאלות ללא ציון"}</small></span>
      </button>}
    </div>
    <dialog ref={dialog} className="try-panel" aria-label="תרגול במפגש"
      onClose={()=>{change(null); window.scrollTo({top:readingY.current,behavior:"instant"})}} onClick={e=>{if(e.target===dialog.current) dialog.current?.close()}}>
      <div className="try-shell">
        <header>
          {lab && <button aria-pressed={mode==="lab"} onClick={()=>open("lab")}>מעבדה</button>}
          {!!items.length && <button aria-pressed={mode==="quick"} onClick={()=>open("quick")}>בדיקה עצמית</button>}
          <button className="try-close" onClick={()=>dialog.current?.close()} aria-label="סגירה וחזרה לקריאה">×</button>
        </header>
        <div className="try-body" ref={scroll} tabIndex={-1} role="region" aria-label={mode==="lab"?"מעבדה":"שאלות חזרה"}>
          {lab && (seenLab || mode==="lab") && <div hidden={mode!=="lab"}>
            {labs.length>1 && <select aria-label="בחירת הדגמה" value={index} onChange={e=>setIndex(Number(e.target.value))}>
              {labs.map((l,i)=><option key={i} value={i}>{l.title}</option>)}
            </select>}
            <WidgetFrame key={index+":"+reset} {...lab} />
            <div className="try-buttons">
              <button onClick={()=>setReset(r=>r+1)}>איפוס הדגמה</button>
              {!!items.length && <button className="go" onClick={()=>open("quick")}>לבדיקה עצמית ←</button>}
            </div>
          </div>}
          {mode==="quick" && q && <>
            <div className="try-caption">שאלה {pos+1} מתוך {cards.length} · ללא השפעה על הציון</div>
            <div className="try-track" aria-hidden="true">{cards.map((c,i)=><i key={c.question.id} data-state={i<pos || (i===pos && selected) ? missed.includes(c.question)?"miss":"ok" : i===pos?"now":""}/>)}</div>
            <div className="try-question"><Md dir="auto">{q.question_md}</Md></div>
            <div className="try-options">
              {cards[pos].order.map((n,j)=>{
                const right=selected && n===q.correct_index;
                const wrong=selected && n===answer && !right;
                return <button key={n} disabled={selected} data-state={right?"ok":wrong?"miss":""} onClick={()=>choose(n)}>
                  <span>{(j+1)+(right?" ✓":wrong?" ×":"")}</span><div><Md dir="auto">{q.options![n]}</Md></div>
                </button>;
              })}
            </div>
            {selected && <div tabIndex={-1} ref={feedback} className="try-feedback">
              <strong>{correct?"נכון!":"כדאי לחזור על זה. התשובה הנכונה מסומנת ב־✓"}</strong>
              {q.explanation_md && <Md dir="auto">{explain(q.explanation_md,cards[pos].order)}</Md>}
              <div className="try-buttons">
                {lab && <button onClick={()=>open("lab")}>לנסות במעבדה</button>}
                <button className="go" onClick={()=>{setPos(p=>p+1);setAnswer(null)}}>{pos+1===cards.length?"לסיכום":"לשאלה הבאה"} ←</button>
              </div>
            </div>}
          </>}
          {mode==="quick" && !q && <div className="try-end" role="status">
            <strong>{cards.length-missed.length} מתוך {cards.length}</strong>
            <p>{missed.length?"אפשר לנסות שוב רק את השאלות שפספסת. הן גם יקבלו עדיפות בסבב הבא בדפדפן הזה.":"כל התשובות נכונות. אפשר להמשיך לקרוא מאותה נקודה."}</p>
            <div className="try-buttons">
              {missed.length>0 && <button className="go" onClick={()=>start(missed)}>חזרה על טעויות ({missed.length})</button>}
              <button onClick={()=>start(items)}>סבב חדש</button>
              <button onClick={()=>dialog.current?.close()}>חזרה לקריאה</button>
            </div>
          </div>}
        </div>
      </div>
    </dialog>
  </>;
}
