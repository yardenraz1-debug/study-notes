"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

export function Reader({children}: {children: ReactNode}) {
  const article = useRef<HTMLElement>(null);
  const progress = useRef<HTMLDivElement>(null);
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
        <button aria-pressed={large} onClick={() => setLarge(!large)}>{large ? "גודל רגיל" : "הגדלת טקסט"}</button>
        <button aria-label="לראש העמוד" onClick={() => window.scrollTo(0,0)}>↑</button>
        <div className="read-line" ref={progress} />
      </div>
      <article ref={article} className={large ? "large" : ""}>{children}</article>
    </div>
  );
}
