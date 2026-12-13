// Fixes for Hebrew (right-to-left) text mixed with English and math, applied to the Markdown tree
// before KaTeX draws the math. Kept free of React and server code so it can be unit tested.
//
// 1. English runs ("2-DOF", "set-point weighting") are wrapped in <bdi dir="ltr">, so the browser
//    keeps them in reading order and brackets around them mirror correctly.
// 2. An equation that sits alone on its line, or is long, becomes display math (its own centred row).
// 3. A short inline equation is glued to the punctuation around it ("(", ").", "ב-"), so a closing
//    bracket never drops to the next line on its own.

import katex from "katex";

type Node = {
  type: string;
  tagName?: string;
  value?: string;
  properties?: Record<string, unknown>;
  children?: Node[];
};

/**
 * A run of English: starts and ends with a letter or digit, holds at least one Latin letter.
 * A leading comparison sign ("< 16 MB", "~5-20 ms") belongs to the run, or Hebrew order would
 * mirror it to the other side and turn "less than" into "more than".
 */
const LATIN = /(?:[<>~≈≤≥±]\s?)?[A-Za-z0-9](?:[A-Za-z0-9 _\u2011\-+.,/:'&#@]*[A-Za-z0-9%])?/g;
const HAS_LETTER = /[A-Za-z]/;

/** Split text into plain pieces and English runs (the runs are marked latin: true). */
export function splitLatin(text: string): { text: string; latin: boolean }[] {
  const out: { text: string; latin: boolean }[] = [];
  let last = 0;
  for (const m of text.matchAll(LATIN)) {
    let run = m[0];
    // A run of digits only ("2026", "10") needs no help, unless it starts with a sign ("< 5") or is
    // a range glued by a non-breaking hyphen ("50\u2011500"), which would otherwise read backwards.
    if (!HAS_LETTER.test(run) && !/^[<>~≈≤≥±]/.test(run) && !run.includes("\u2011")) continue;
    // Do not swallow a trailing "." ":" or "," that ends the Hebrew sentence.
    run = run.replace(/[ .:,]+$/, "");
    const start = m.index!;
    if (start > last) out.push({ text: text.slice(last, start), latin: false });
    out.push({ text: run, latin: true });
    last = start + run.length;
  }
  if (last < text.length) out.push({ text: text.slice(last), latin: false });
  return out;
}

/** Rough printed width of a LaTeX formula, in characters (a fraction counts its wider half). */
export function mathWidth(tex: string): number {
  let t = tex
    .replace(/\\(left|right|big|Big|bigg|Bigg)\b/g, "")
    .replace(/\\(text|mathrm|operatorname|mathbf|mathit|hat|bar|tilde|vec|underbrace|overline)\s*/g, "")
    .replace(/\\[,;:! ]/g, "")
    .replace(/_\{[^{}]*\}|\^\{[^{}]*\}/g, "x") // a sub/superscript adds about one character
    .replace(/[_^]/g, "");
  // \frac{a}{b}: only the wider of the two lines counts.
  for (let i = 0; i < 5 && /\\[dt]?frac/.test(t); i++) {
    t = t.replace(/\\[dt]?frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, (_, a: string, b: string) => (a.length >= b.length ? a : b));
  }
  t = t.replace(/\\[A-Za-z]+/g, "x").replace(/[{}\s]/g, "");
  return t.length;
}

/** Equations wider than this become their own row. A phone line holds about 30 characters. */
export const DISPLAY_WIDTH = 24;
/** A formula with "=" and a fraction gets its own row from this width: inline it is cramped and tiny. */
export const FRACTION_WIDTH = 12;

/** Should this inline equation be drawn as its own row? (inBrackets: it sits inside "( ... )") */
export function wantsOwnRow(tex: string, inBrackets: boolean): boolean {
  const w = mathWidth(tex);
  if (w > DISPLAY_WIDTH * 1.6) return true;
  if (inBrackets) return false;
  return w > DISPLAY_WIDTH || (w >= FRACTION_WIDTH && tex.includes("=") && /\\[dt]?frac/.test(tex));
}

/**
 * Split a display formula that is wider than a phone into rows, breaking before a top-level
 * + or - (never inside brackets or a fraction), with the "=" signs lined up:
 *   E_m = A - B - C - D   ->   \begin{aligned} E_m &= A - B \\ &\quad - C - D \end{aligned}
 * Returns the formula unchanged when it fits, has no "=", or has nowhere safe to break.
 */
export function splitWide(tex: string, maxWidth = 20): string {
  // Display math is drawn about 20% larger, so a phone row holds about 22 characters of it.
  if (mathWidth(tex) <= 22 || /\\begin|\\\\|&/.test(tex)) return tex;
  // Find top-level positions: the first "=", and every binary + or - after it.
  let depth = 0;
  let eq = -1;
  const cuts: number[] = [];
  for (let i = 0; i < tex.length; i++) {
    const ch = tex[i];
    if (tex.startsWith("\\left", i)) { depth++; i += 4; continue; }
    if (tex.startsWith("\\right", i)) { depth--; i += 5; continue; }
    if (ch === "\\") { i++; continue; } // skip an escaped character such as \{ or \%
    if (ch === "{" || ch === "(" || ch === "[") depth++;
    else if (ch === "}" || ch === ")" || ch === "]") depth--;
    else if (depth === 0 && ch === "=" && eq < 0) eq = i;
    else if (depth === 0 && eq >= 0 && (ch === "+" || ch === "-")) {
      const before = tex.slice(eq + 1, i).trim();
      // Not a subtraction when it follows ^ or _ (x_k^-) or another operator (= -x).
      if (before && !/[=+\-*/(,^_&]$/.test(before)) cuts.push(i);
    }
  }
  if (eq < 0 || cuts.length === 0) return tex;
  const lhs = tex.slice(0, eq).trim();
  const parts: string[] = [];
  let from = eq + 1;
  for (const c of cuts) {
    parts.push(tex.slice(from, c).trim());
    from = c;
  }
  parts.push(tex.slice(from).trim());
  // Pack the terms into rows that fit.
  const rows: string[] = [];
  let row = "";
  for (const part of parts) {
    const next = row ? `${row} ${part}` : part;
    if (row && mathWidth(next) + (rows.length ? 0 : mathWidth(lhs) + 1) > maxWidth) {
      rows.push(row);
      row = part;
    } else row = next;
  }
  rows.push(row);
  if (rows.length < 2) return tex;
  const out = `\\begin{aligned} ${lhs} &= ${rows[0]} ${rows.slice(1).map((r) => `\\\\ &\\quad ${r}`).join(" ")} \\end{aligned}`;
  // Safety net: if the split formula does not parse, show the original (it then shrinks to fit).
  try {
    katex.renderToString(out, { displayMode: true, throwOnError: true });
    return out;
  } catch {
    return tex;
  }
}

const cls = (n: Node): string[] => {
  const c = n.properties?.className;
  return Array.isArray(c) ? (c as string[]) : typeof c === "string" ? c.split(" ") : [];
};
const isInlineMath = (n: Node | undefined) => !!n && n.type === "element" && n.tagName === "code" && cls(n).includes("math-inline");
const isText = (n: Node | undefined): n is Node & { value: string } => !!n && n.type === "text";
const isBreak = (n: Node | undefined) => !!n && n.type === "element" && n.tagName === "br";
const mathSource = (n: Node) => (n.children ?? []).map((c) => c.value ?? "").join("");

const SKIP = new Set(["code", "pre", "bdi", "script", "style"]);
const OPEN_END = /(\(|\[|\{|(?:^|\s)[א-ת]{1,3}-)$/; // "(" or a prefix like "ב-" right before the math
const CLOSE_START = /^[)\]}.,;:!?%׳״"']+/;

const inTableCell = (n: Node) => n.tagName === "td" || n.tagName === "th" || cls(n).includes("cell");

function toDisplay(n: Node) {
  n.properties = { ...n.properties, className: ["language-math", "math-display"] };
  const tex = mathSource(n);
  const split = splitWide(tex);
  if (split !== tex) n.children = [{ type: "text", value: split }];
}

function fixChildren(parent: Node) {
  const kids = parent.children;
  if (!kids) return;

  // Pass 1: decide which equations get their own row.
  for (let i = 0; i < kids.length; i++) {
    const n = kids[i];
    if (!isInlineMath(n)) continue;
    const prev = kids[i - 1];
    const next = kids[i + 1];
    const startsLine = !prev || isBreak(prev) || (isText(prev) && /\n\s*$/.test(prev.value));
    const endsLine = !next || isBreak(next) || (isText(next) && /^[\s.,;:]*(\n|$)/.test(next.value));
    const inBrackets = isText(prev) && /\($/.test(prev.value) && isText(next) && /^\)/.test(next.value);
    const alone = startsLine && endsLine && !inTableCell(parent);
    if (alone || wantsOwnRow(mathSource(n), inBrackets)) {
      toDisplay(n);
      // A lone "." or ":" after a display equation would sit on a row of its own: drop it.
      if (isText(next)) next.value = next.value.replace(/^[ \t]*[.,;:](?=\s|$)/, "");
    }
  }

  // Pass 2: glue short inline equations to the brackets and punctuation next to them.
  const out: Node[] = [];
  for (let i = 0; i < kids.length; i++) {
    const n = kids[i];
    if (!isInlineMath(n)) {
      out.push(n);
      continue;
    }
    const group: Node[] = [];
    const prev = out[out.length - 1];
    if (isText(prev)) {
      const m = prev.value.match(OPEN_END);
      if (m) {
        const lead = m[0].trimStart();
        prev.value = prev.value.slice(0, prev.value.length - lead.length);
        group.push({ type: "text", value: lead });
      }
    }
    group.push(n);
    const next = kids[i + 1];
    if (isText(next)) {
      const m = next.value.match(CLOSE_START);
      if (m) {
        next.value = next.value.slice(m[0].length);
        group.push({ type: "text", value: m[0] });
      }
    }
    out.push(group.length === 1 ? n : { type: "element", tagName: "span", properties: { className: ["nobr"] }, children: group });
  }
  parent.children = out.filter((c) => !(isText(c) && c.value === ""));

  // Pass 3: isolate English runs in the remaining text, then go deeper.
  // In table cells, a number range ("0.25-0.5", "50,000-500,000") must not break at its hyphen.
  const inCell = inTableCell(parent);
  const final: Node[] = [];
  for (const c of parent.children) {
    if (inCell && isText(c)) c.value = c.value.replace(/(\d)-(?=[\d~])/g, "$1\u2011");
    if (isText(c) && /[A-Za-z<>~≈≤≥±\u2011]/.test(c.value)) {
      for (const piece of splitLatin(c.value)) {
        final.push(
          piece.latin
            ? { type: "element", tagName: "bdi", properties: { dir: "ltr" }, children: [{ type: "text", value: piece.text }] }
            : { type: "text", value: piece.text },
        );
      }
      continue;
    }
    if (c.type === "element" && !SKIP.has(c.tagName ?? "") && !cls(c).includes("nobr")) fixChildren(c);
    final.push(c);
  }
  parent.children = final;
}

/** Plain text of a node, math as its TeX source (good enough for a column name). */
function textOf(n: Node): string {
  if (n.type === "text") return n.value ?? "";
  return (n.children ?? []).map(textOf).join("");
}

/**
 * Give every table cell its column name (data-label), so a table too wide for the phone can be
 * shown as one card per row with "name: value" lines (FitContent.tsx and globals.css).
 */
function labelCells(n: Node) {
  if (n.type === "element" && n.tagName === "table") {
    const rows: Node[] = [];
    const collect = (x: Node) => {
      if (x.type === "element" && x.tagName === "tr") rows.push(x);
      else (x.children ?? []).forEach(collect);
    };
    collect(n);
    const header = rows[0]?.children?.filter((c) => c.type === "element" && c.tagName === "th") ?? [];
    const names = header.map((h) => textOf(h).replace(/\$\$/g, "").trim());
    for (const tr of rows.slice(1)) {
      let col = 0;
      for (const td of tr.children ?? []) {
        if (td.type !== "element" || td.tagName !== "td") continue;
        if (names[col]) td.properties = { ...td.properties, dataLabel: names[col] };
        // One wrapper per cell, so in the card layout the value stays one piece next to its name.
        td.children = [{ type: "element", tagName: "span", properties: { className: ["cell"] }, children: td.children ?? [] }];
        col++;
      }
    }
    return;
  }
  (n.children ?? []).forEach(labelCells);
}

/** rehype plugin: put it before rehype-katex. */
export function rehypeStudyText() {
  return (tree: Node) => {
    labelCells(tree);
    fixChildren(tree);
  };
}
