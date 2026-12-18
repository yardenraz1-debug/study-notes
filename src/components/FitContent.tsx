"use client";

import { useEffect, useRef, type ReactNode } from "react";

// Measure the whole typeset expression, including fractions, after fonts load.
// A very long expression stays legible in its own scroll area.
function fit(root: HTMLElement) {
  if (!root.clientWidth) return;
  for (const wrap of root.querySelectorAll<HTMLElement>(".table-wrap")) {
    wrap.classList.remove("stacked");
    const table = wrap.querySelector("table");
    if (table && table.scrollWidth > wrap.clientWidth + 2) wrap.classList.add("stacked");
  }
  const nodes = Array.from(root.querySelectorAll<HTMLElement>(".katex"));
  for (const el of nodes) {
    el.style.fontSize = "";
    el.style.maxWidth = "";
    el.classList.remove("math-scroll");
  }
  const sizes = nodes.map(el => {
    const row = el.closest<HTMLElement>(".katex-display");
    const holder = row ?? el.closest<HTMLElement>(".cell,li,p,td,th,blockquote") ?? root;
    const css = getComputedStyle(holder);
    const available = Math.min(root.clientWidth, holder.clientWidth || root.clientWidth)
      - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight) - (el.closest(".nobr") ? 24 : 4);
    return { row, available, width: el.scrollWidth, size: parseFloat(getComputedStyle(el).fontSize) };
  });
  nodes.forEach((el, i) => {
    const { row, available, width, size } = sizes[i];
    if (!width || available <= 0) return;
    const ratio = Math.min(1, available / width);
    const scale = Math.max(.72, ratio);
    if (ratio < 1) el.style.fontSize = size * scale + "px";
    row?.classList.toggle("too-wide", ratio < scale);
    if (!row && ratio < scale) {
      el.classList.add("math-scroll");
      el.style.maxWidth = available + "px";
    } else el.style.maxWidth = "";
    if (el.closest("button,a,summary,[role=button]") && !el.classList.contains("inspect-math")) return;
    if (!row && ratio === 1) return;
    el.classList.add("inspect-math");
    el.tabIndex = 0;
    el.setAttribute("role","button");
    el.setAttribute("aria-haspopup","dialog");
    el.setAttribute("aria-label","הגדלת נוסחה " + (el.querySelector("annotation")?.textContent ?? ""));
  });
}

// Clone only rendered KaTeX nodes. The dialog lives outside reading/quiz layout.
function inspect(source: HTMLElement) {
  const modal = document.createElement("dialog");
  modal.className = "math-lens";
  modal.setAttribute("aria-label","תצוגת נוסחה");
  const tools = document.createElement("div");
  const pane = document.createElement("div");
  pane.dir = "ltr";
  pane.tabIndex = 0;
  const formula = source.cloneNode(true) as HTMLElement;
  formula.className = "katex";
  formula.removeAttribute("style");
  for (const attr of ["role","tabindex","aria-label","aria-haspopup"]) formula.removeAttribute(attr);
  pane.append(formula);
  let size = 24;
  const button = (label: string, action: () => void) => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = label;
    b.onclick = action;
    tools.append(b);
    return b;
  };
  const resize = (n: number) => { size = Math.min(48, Math.max(12,n)); formula.style.fontSize = size+"px"; };
  button("סגירה", () => modal.close());
  button("הגדלה", () => resize(size+4));
  button("הקטנה", () => resize(size-4));
  const tex = source.querySelector("annotation")?.textContent;
  if (tex) {
    const code = document.createElement("pre");
    code.dir = "ltr";
    code.hidden = true;
    code.textContent = tex;
    const copy = button("העתקת LaTeX", async () => {
      try { await navigator.clipboard.writeText(tex); copy.textContent = "הועתק ✓"; }
      catch { code.hidden = false; copy.textContent = "סימון ידני"; }
    });
    modal.append(code);
  }
  modal.prepend(tools,pane);
  document.body.append(modal);
  modal.onclose = () => { modal.remove(); source.focus({preventScroll:true}); };
  modal.onclick = e => { if (e.target === modal) modal.close(); };
  modal.showModal();
  resize(size);
}

export function FitContent({className, dir, children}: {className:string; dir?:string; children:ReactNode}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    let last = "";
    const run = () => {
      const key = root.clientWidth + "/" + getComputedStyle(root).fontSize;
      if (last === key) return;
      last = key;
      fit(root);
    };
    const activate = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent && e.key !== "Enter" && e.key !== " ") return;
      const formula = e.target instanceof Element && e.target.closest<HTMLElement>(".inspect-math");
      if (!formula || window.getSelection()?.toString()) return;
      e.preventDefault();
      e.stopPropagation();
      if (formula.closest(".recall-mode") && !formula.hasAttribute("data-shown")) {
        formula.setAttribute("data-shown","true");
        return;
      }
      inspect(formula);
    };
    root.addEventListener("click", activate);
    root.addEventListener("keydown", activate);
    run();
    const ro = new ResizeObserver(run);
    ro.observe(root);
    let alive = true;
    document.fonts?.ready.then(() => { if (alive) { last=""; run(); } });
    return () => {
      alive = false;
      ro.disconnect();
      root.removeEventListener("click",activate);
      root.removeEventListener("keydown",activate);
    };
  },[children]);
  return <div ref={ref} className={className} dir={dir}>{children}</div>;
}
