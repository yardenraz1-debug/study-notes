"use client";

import { ControlLab } from "@/components/ControlLab";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { Practice, type Mode, type PracticeData } from "./Practice";

export function Reader({children,practice}: {children: ReactNode; practice?: PracticeData}) {
  const [mode, setMode] = useState<Mode|null>(null);
  const openPractice = useRef<((mode:Mode)=>void)|null>(null);
  const last = useRef<Mode>(practice?.labs.length ? "lab":"quick");
  const enabled = practice && (practice.labs.length>0 || practice.items.length>0);
  const article = useRef<HTMLElement>(null);
  const progress = useRef<HTMLDivElement>(null);
  const [recall,setRecall] = useState(false);
  const [hasMath,setHasMath] = useState(false);
  const [feedbackCourse,setFeedbackCourse] = useState(false);
  const [large, setLarge] = useState(false);
  const [headings, setHeadings] = useState<string[]>([]);

  useEffect(() => {
    const el = article.current;
    if (!el) return;
    const titles = Array.from(el.querySelectorAll("h1,h2,h3,h4"), h => h.textContent || "");
    const update = () => {
      const rect = el.getBoundingClientRect();
      const fraction = (window.innerHeight - rect.top) / Math.max(1, rect.height);
      if (progress.current) progress.current.style.transform = "scaleX(" + Math.min(1, Math.max(0, fraction)) + ")";
    };
    const frame = requestAnimationFrame(() => {
      setHeadings(titles);
      setHasMath(!!el.querySelector(".katex-display"));
      setFeedbackCourse(location.pathname.split("/").includes("mashov") || /loop shaping|שולי פאזה|תרשים בודה/i.test(el.textContent || ""));
      update();
    });
    const observer = new ResizeObserver(update);
    observer.observe(el);
    window.addEventListener("scroll", update, {passive: true});
    window.addEventListener("resize", update);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [children]);

  return (
    <div className="reader">
      <div className="read-tools">
        {headings.length ? (
          <select aria-label="מעבר לנושא" value="" onChange={e => {
            const i = Number(e.target.value);
            const target = article.current?.querySelectorAll<HTMLElement>("h1,h2,h3,h4")[i];
            if (target) {
              target.tabIndex = -1;
              target.focus({preventScroll: true});
              target.scrollIntoView();
            }
          }}>
            <option value="" disabled>מעבר לנושא</option>
            {headings.map((title,i) => <option key={i} value={i}>{title}</option>)}
          </select>
        ) : <strong className="flex-1">סיכום המפגש</strong>}
        {enabled && <button style={{background:"var(--sea)",color:"var(--card)"}} aria-haspopup="dialog" onClick={()=>openPractice.current?.(last.current)}>תרגול</button>}
        <button aria-label={large?"גודל רגיל":"הגדלת טקסט"} aria-pressed={large} onClick={() => setLarge(!large)}>{large ? "א−" : "א+"}</button>
        <button aria-label="לראש העמוד" onClick={() => window.scrollTo(0,0)}>↑</button>
        <div className="read-line" ref={progress} />
      </div>
      {enabled && <Practice data={practice} mode={mode} launcher={openPractice} change={next=>{if(next) last.current=next;setMode(next)}} />}
      {feedbackCourse && <ControlLab />}
      {hasMath && <div className="recall-tools">
        <button aria-pressed={recall} onClick={()=>{
          article.current?.querySelectorAll("[data-shown]").forEach(el=>el.removeAttribute("data-shown"));
          setRecall(!recall);
        }}>{recall?"הצגת כל הנוסחאות":"בחן את עצמך"}</button>
        <span>{recall?"נסה לשחזר כל נוסחה ואז לחץ לגילוי":"לחץ על נוסחה בשורה נפרדת להגדלה והעתקה"}</span>
      </div>}
      <article ref={article} className={(large ? "large " : "")+(recall?"recall-mode":"")}>{children}</article>
    </div>
  );
}
