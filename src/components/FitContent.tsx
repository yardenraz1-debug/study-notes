"use client";

// Makes markdown content fit the phone's width with no sideways scrolling:
// - a display equation that is too wide is drawn smaller until it fits (down to 55%);
// - an inline equation wider than the whole line is drawn smaller the same way;
// - a table too wide for the screen turns into cards, one per row, each value under its
//   column name (the names come from data-label, set in src/lib/mdBidi.ts).
// It measures again when the width changes (rotating the phone) and once the math fonts load.
import { useEffect, useRef, type ReactNode } from "react";

const MIN_SCALE = 0.55;

function fit(root: HTMLElement) {
  for (const wrap of root.querySelectorAll<HTMLElement>(".table-wrap")) {
    wrap.classList.remove("stacked");
    const table = wrap.querySelector("table");
    if (table && table.scrollWidth > wrap.clientWidth + 2) wrap.classList.add("stacked");
  }
  for (const el of root.querySelectorAll<HTMLElement>(".katex-display")) {
    el.style.fontSize = "";
    el.classList.remove("too-wide");
    if (el.scrollWidth > el.clientWidth + 1) {
      const scale = (el.clientWidth / el.scrollWidth) * 0.98;
      el.style.fontSize = `${Math.max(MIN_SCALE, scale)}em`;
      // Still too wide even at the smallest size: only then may it scroll.
      if (el.scrollWidth > el.clientWidth + 1) el.classList.add("too-wide");
    }
  }
  const lineWidth = root.clientWidth;
  for (const el of root.querySelectorAll<HTMLElement>(".katex")) {
    if (el.closest(".katex-display")) continue;
    el.style.fontSize = "";
    const w = el.getBoundingClientRect().width;
    if (w > lineWidth) el.style.fontSize = `${1.21 * Math.max(MIN_SCALE, (lineWidth / w) * 0.98)}em`;
  }
}

export function FitContent({ className, dir, children }: { className: string; dir?: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    let lastWidth = -1;
    const run = () => {
      if (root.clientWidth === lastWidth) return; // height changes (our own resizing) are ignored
      lastWidth = root.clientWidth;
      fit(root);
    };
    run();
    const ro = new ResizeObserver(run);
    ro.observe(root);
    let alive = true;
    document.fonts?.ready.then(() => {
      if (!alive) return;
      lastWidth = -1;
      run();
    });
    return () => {
      alive = false;
      ro.disconnect();
    };
  }, [children]);
  return (
    <div ref={ref} className={className} dir={dir}>
      {children}
    </div>
  );
}
