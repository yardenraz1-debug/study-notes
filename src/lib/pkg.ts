// Checks a session package before it is pushed (the Import screen), and summarises it for the preview.
// Plain module, no server imports, so it can be tested. The database function study.push_package
// checks again; this gives friendlier Hebrew messages first.
import { BOX_TYPES } from "./types";
import { widgetProblem } from "./widget";

export type PkgSummary = {
  course: string;
  session: string;
  madeBy: string;
  concepts: number;
  questions: number;
  mcq: number;
  open: number;
  sheet: "full" | "append";
  sections: number;
  widgets: number;
  rulesVersion: number;
};

export type PkgCheck = { ok: true; pkg: Record<string, unknown>; summary: PkgSummary; warnings: string[] } | { ok: false; errors: string[] };

const DASHES = /[–—]/;

/** Pull the JSON object out of what was pasted (Gemini sometimes wraps it in ```json fences or adds text around it). */
export function extractJson(text: string): unknown {
  const t = text.trim();
  // First "{" to last "}" drops an outer fence or text around it. Never match on ``` itself:
  // the lesson's own code blocks inside the JSON strings use it too.
  const start = t.indexOf("{");
  const end = t.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("לא נמצא אובייקט JSON בטקסט שהודבק");
  try {
    return JSON.parse(t.slice(start, end + 1));
  } catch (e) {
    throw new Error("ה-JSON לא תקין: " + (e instanceof Error ? e.message : String(e)));
  }
}

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const str = (v: unknown) => typeof v === "string" && v.trim().length > 0;

export function checkPackage(raw: unknown, currentRulesVersion: number): PkgCheck {
  const errors: string[] = [];
  const warnings: string[] = [];
  if (!isObj(raw)) return { ok: false, errors: ["החבילה צריכה להיות אובייקט JSON"] };
  const pkg = raw;

  if (pkg.rules_version !== currentRulesVersion) {
    errors.push(`גרסת הכללים בחבילה היא ${String(pkg.rules_version)}, והגרסה הנוכחית היא ${currentRulesVersion}. העתק שוב את הכללים ל-Gemini.`);
  }
  if (pkg.made_by !== "claude" && pkg.made_by !== "gemini") errors.push("made_by חייב להיות claude או gemini");

  const course = pkg.course;
  if (!isObj(course) || !str(course.slug) || !str(course.name_he)) errors.push("חסר course עם slug ו-name_he");

  const session = pkg.session;
  if (!isObj(session)) errors.push("חסר session");
  else {
    if (session.kind !== "lecture" && session.kind !== "recitation") errors.push("session.kind חייב להיות lecture או recitation");
    if (!Number.isInteger(session.number)) errors.push("session.number חייב להיות מספר שלם");
    if (!str(session.title)) errors.push("חסר session.title");
    if (session.date && !/^\d{4}-\d{2}-\d{2}$/.test(String(session.date))) errors.push("session.date צריך להיות בפורמט YYYY-MM-DD");
  }

  const concepts = Array.isArray(pkg.concepts) ? pkg.concepts : [];
  if (!Array.isArray(pkg.concepts)) warnings.push("אין רשימת concepts");
  concepts.forEach((c, i) => {
    if (!isObj(c) || !str(c.key) || !str(c.title) || !str(c.body_md) || !str(c.topic)) errors.push(`concept ${i + 1}: חסרים key, topic, title או body_md`);
    else if (!(BOX_TYPES as readonly string[]).includes(String(c.box_type))) errors.push(`concept ${i + 1}: box_type לא מוכר (${String(c.box_type)})`);
  });

  let sheet: "full" | "append" | null = null;
  let sections = 0;
  if (isObj(pkg.cheat_sheet)) {
    sheet = "full";
    const s = pkg.cheat_sheet.sections;
    if (!Array.isArray(s)) errors.push("cheat_sheet.sections חייב להיות רשימה");
    else sections = s.length;
  } else if (isObj(pkg.cheat_sheet_append)) {
    sheet = "append";
    const s = pkg.cheat_sheet_append.sections;
    sections = Array.isArray(s) ? s.length : 0;
  } else errors.push("חסר cheat_sheet או cheat_sheet_append");

  // Interactive blocks: checked here so a bad one never reaches the sheet.
  const sheetPart = (isObj(pkg.cheat_sheet) ? pkg.cheat_sheet : isObj(pkg.cheat_sheet_append) ? pkg.cheat_sheet_append : {}) as Record<string, unknown>;
  let widgets = 0;
  for (const sec of Array.isArray(sheetPart.sections) ? sheetPart.sections : []) {
    for (const b of isObj(sec) && Array.isArray(sec.blocks) ? sec.blocks : []) {
      if (!isObj(b) || b.type !== "widget") continue;
      widgets++;
      const problem = !str(b.title) ? "חסרה כותרת" : widgetProblem(b.html);
      if (problem) errors.push(`רכיב אינטראקטיבי "${String(b.title ?? "")}": ${problem}`);
    }
  }

  const questions = Array.isArray(pkg.questions) ? pkg.questions : [];
  let mcq = 0;
  let open = 0;
  questions.forEach((q, i) => {
    const n = i + 1;
    if (!isObj(q) || !str(q.question_md)) {
      errors.push(`שאלה ${n}: חסר question_md`);
      return;
    }
    if (q.kind === "mcq") {
      mcq++;
      if (!Array.isArray(q.options) || q.options.length !== 4) errors.push(`שאלה ${n}: לשאלה אמריקאית צריכות להיות בדיוק 4 תשובות`);
      if (!Number.isInteger(q.correct_index) || (q.correct_index as number) < 0 || (q.correct_index as number) > 3)
        errors.push(`שאלה ${n}: correct_index חייב להיות 0 עד 3`);
      if (!str(q.explanation_md)) warnings.push(`שאלה ${n}: אין הסבר`);
    } else if (q.kind === "open") {
      open++;
      if (!str(q.answer_md)) errors.push(`שאלה ${n}: לשאלה פתוחה חסר answer_md`);
    } else errors.push(`שאלה ${n}: kind חייב להיות mcq או open`);
  });
  if (questions.length === 0) warnings.push("אין שאלות בחבילה");
  else if (mcq / questions.length < 0.6) warnings.push("פחות מ-60% מהשאלות אמריקאיות (הכללים מבקשים כ-80%)");

  if (DASHES.test(JSON.stringify(pkg))) warnings.push("יש בחבילה מקפים ארוכים (– או —); הכללים מבקשים רק -");

  if (errors.length) return { ok: false, errors };
  const c = course as Record<string, unknown>;
  const s = session as Record<string, unknown>;
  return {
    ok: true,
    pkg,
    warnings,
    summary: {
      course: String(c.name_he),
      session: `${s.kind === "lecture" ? "הרצאה" : "תרגול"} ${String(s.number)}: ${String(s.title)}`,
      madeBy: String(pkg.made_by),
      concepts: concepts.length,
      questions: questions.length,
      mcq,
      open,
      sheet: sheet!,
      sections,
      widgets,
      rulesVersion: Number(pkg.rules_version),
    },
  };
}
