import { test } from "node:test";
import assert from "node:assert/strict";
import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkMath from "remark-math";
import remarkGfm from "remark-gfm";
import remarkRehype from "remark-rehype";
import rehypeKatex from "rehype-katex";
import rehypeStringify from "rehype-stringify";
import { mathWidth, rehypeStudyText, splitLatin, wantsOwnRow } from "../src/lib/mdBidi";

async function html(md: string, katex = false): Promise<string> {
  const p = unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(remarkMath, { singleDollarTextMath: false })
    .use(remarkRehype)
    .use(rehypeStudyText);
  if (katex) p.use(rehypeKatex);
  return String(await p.use(rehypeStringify).process(md));
}

test("splitLatin isolates English runs, not numbers or the sentence end", () => {
  assert.deepEqual(splitLatin("שגיאת העקיבה במבנה 2-DOF ושקילות"), [
    { text: "שגיאת העקיבה במבנה ", latin: false },
    { text: "2-DOF", latin: true },
    { text: " ושקילות", latin: false },
  ]);
  assert.deepEqual(
    splitLatin("וגם set-point weighting שקול").map((p) => p.text),
    ["וגם ", "set-point weighting", " שקול"],
  );
  assert.deepEqual(splitLatin("בתדר 10 הרץ"), [{ text: "בתדר 10 הרץ", latin: false }]);
  assert.equal(splitLatin("עובד עם Wear leveling.").at(-1)!.text, ".");
});

test("mathWidth: short symbols stay small, long formulas are wide", () => {
  assert.ok(mathWidth("C") <= 2);
  assert.ok(mathWidth("T_{yd} = \\frac{1}{1+L}") < 24);
  assert.ok(mathWidth("E_m = \\frac{1}{1+L}\\left(1 - \\frac{P}{P_n}\\right) M R - T_{yd_1} D_1 - T_{yd} D - T_{yn} n") > 24);
});

test("an equation alone on its line becomes display math", async () => {
  const out = await html("ומתקבל:\n$$E_m = R_m - Y$$\n- אם משהו");
  assert.match(out, /math-display/);
});

test("a long equation inside a sentence becomes display math, a short one stays inline", async () => {
  const out = await html(
    "נותנים $$T_{yr} = \\frac{P M (1 + P_n C)}{P_n (1 + PC)}$$ לכל פלאנט $$P$$ וזהו.",
  );
  assert.equal((out.match(/math-display/g) ?? []).length, 1);
  assert.equal((out.match(/math-inline/g) ?? []).length, 1);
});

test("brackets and punctuation stay glued to a short equation", async () => {
  const out = await html("פחות רעש באות הבקרה ($$T_{un} = -\\frac{C}{1+L}$$). ובלי תלות ב-$$C$$.");
  assert.match(out, /<span class="nobr">\(<code[^>]*>[^<]*<\/code>\)\.<\/span>/);
  assert.match(out, /<span class="nobr">ב-<code[^>]*>C<\/code>\.<\/span>/);
});

test("English in text and table cells is isolated; code is left alone", async () => {
  const out = await html("| רמה | זמן |\n|---|---|\n| Main Memory | 50-250 ns |\n\nבמבנה 2-DOF עם `$display`");
  assert.match(out, /<td data-label="רמה"><span class="cell"><bdi dir="ltr">Main Memory<\/bdi>/);
  assert.match(out, /<bdi dir="ltr">50\u2011250 ns<\/bdi>/);
  assert.match(out, /<bdi dir="ltr">2-DOF<\/bdi>/);
  assert.match(out, /<code>\$display<\/code>/);
});

test("KaTeX still renders after the changes", async () => {
  const out = await html("ומתקבל:\n$$E_m = \\frac{1}{1+L}$$\n\nקצר ($$x$$).", true);
  assert.match(out, /katex-display/);
  assert.match(out, /class="nobr">\(<span class="katex">/);
  assert.doesNotMatch(out, /katex-error/);
});

test("wantsOwnRow: fractions with = get a row, small ones and bracketed asides stay inline", () => {
  assert.equal(wantsOwnRow("T_{yr} = \\frac{P M (1 + P_n C)}{P_n (1 + PC)}", false), true);
  assert.equal(wantsOwnRow("T_{yd} = \\frac{1}{1+L}", false), false);
  assert.equal(wantsOwnRow("F_r = M/P_n", false), false);
  assert.equal(wantsOwnRow("T_{yr} = \\frac{P M (1 + P_n C)}{P_n (1 + PC)}", true), false);
});

test("splitWide breaks a too-wide formula at top-level + and -, never inside brackets", async () => {
  const { splitWide } = await import("../src/lib/mdBidi");
  const em = "E_m = \\frac{1}{1+L}\\left(1 - \\frac{P}{P_n}\\right) M R - T_{yd_1} D_1 - T_{yd} D - T_{yn} n";
  const out = splitWide(em);
  assert.match(out, /^\\begin\{aligned\} E_m &= /);
  assert.match(out, /\\\\ &\\quad - /);
  assert.ok(out.includes("\\left(1 - \\frac{P}{P_n}\\right)"), "the bracket stays whole");
  assert.equal(splitWide("x = 1"), "x = 1");
  assert.equal(splitWide("a + b + c + d + e + f + g + h + i + j + k + l"), "a + b + c + d + e + f + g + h + i + j + k + l"); // no "="
});

test("comparison signs and ranges stay with their numbers", () => {
  assert.deepEqual(splitLatin("< 16 MB").map((p) => p.latin), [true]);
  assert.equal(splitLatin("זמן ~5-20 ms")[1].text, "~5-20 ms");
  assert.equal(splitLatin("גודל < 5")[1].text, "< 5");
  assert.deepEqual(splitLatin("50\u2011500"), [{ text: "50\u2011500", latin: true }]);
});

test("KaTeX renders the split formula and table ranges get a non-breaking hyphen", async () => {
  const out = await html("ומתקבל:\n$$E_m = \\frac{1}{1+L}\\left(1 - \\frac{P}{P_n}\\right) M R - T_{yd_1} D_1 - T_{yd} D - T_{yn} n$$\n\n| a | b |\n|---|---|\n| x | 0.25-0.5 ns |", true);
  assert.doesNotMatch(out, /katex-error/);
  assert.match(out, /0\.25‑0\.5 ns/);
});

test("a number-only range in a table cell keeps its order", async () => {
  const out = await html("| a |\n|---|\n| 50,000-500,000 |");
  assert.match(out, /<td data-label="a"><span class="cell"><bdi dir="ltr">50,000\u2011500,000<\/bdi><\/span><\/td>/);
});

test("splitWide does not cut at a superscript minus, and never returns broken TeX", async () => {
  const { splitWide } = await import("../src/lib/mdBidi");
  const katex = (await import("katex")).default;
  const tex = "\\hat{x}_k = \\hat{x}_k^- + K_k (y_k - C \\hat{x}_k^-) \\quad (\\text{Correct})";
  const out = splitWide(tex);
  assert.ok(!out.includes("^ \\\\"), out);
  assert.doesNotThrow(() => katex.renderToString(out, { displayMode: true, throwOnError: true }));
  for (const t of ["a = b^- - c^- - d_- - e - f - g - h - i - j - k - l", "x = \\frac{a}{b} - \\left( c - d \\right) - e - f - g - h - i - j - k"]) {
    assert.doesNotThrow(() => katex.renderToString(splitWide(t), { displayMode: true, throwOnError: true }), t);
  }
});
