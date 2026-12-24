import { test } from "node:test";
import assert from "node:assert/strict";
import { checkPackage, extractJson } from "../src/lib/pkg";

const good = () => ({
  rules_version: 1,
  made_by: "gemini",
  course: { slug: "tachan", name_he: "תכן" },
  session: { kind: "recitation", number: 6, title: "Testbench & threads", date: "2026-12-17" },
  concepts: [{ key: "mailbox", topic: "Threads", title: "תיבת דואר", box_type: "concept", body_md: "..." }],
  cheat_sheet_append: { glossary: [], sections: [{ topic: "Threads", title_he: "חוטים", blocks: [] }] },
  questions: [
    { kind: "mcq", question_md: "?", options: ["a", "b", "c", "d"], correct_index: 2, explanation_md: "x", concept_key: "mailbox" },
    { kind: "mcq", question_md: "?", options: ["a", "b", "c", "d"], correct_index: 0, explanation_md: "x", concept_key: "mailbox" },
    { kind: "mcq", question_md: "?", options: ["a", "b", "c", "d"], correct_index: 1, explanation_md: "x", concept_key: "mailbox" },
    { kind: "open", question_md: "?", answer_md: "step by step", concept_key: "mailbox" },
  ],
});

test("a good package passes and is summarised", () => {
  const r = checkPackage(good(), 1);
  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.equal(r.summary.mcq, 3);
  assert.equal(r.summary.open, 1);
  assert.equal(r.summary.sheet, "append");
  assert.equal(r.summary.sections, 1);
  assert.match(r.summary.session, /תרגול 6/);
  assert.deepEqual(r.warnings, []);
});

test("an old rules version is refused", () => {
  const r = checkPackage(good(), 2);
  assert.equal(r.ok, false);
  if (r.ok) return;
  assert.match(r.errors.join(" "), /גרסת הכללים/);
});

test("a multiple-choice question needs 4 options and an index 0 to 3", () => {
  const p = good();
  p.questions[0].options = ["a", "b", "c"];
  p.questions[1].correct_index = 4;
  const r = checkPackage(p, 1);
  assert.equal(r.ok, false);
  if (r.ok) return;
  assert.equal(r.errors.length, 2);
});

test("an open question needs a worked answer", () => {
  const p = good();
  delete (p.questions[3] as Record<string, unknown>).answer_md;
  const r = checkPackage(p, 1);
  assert.equal(r.ok, false);
});

test("a package without any cheat sheet is refused", () => {
  const p = good() as Record<string, unknown>;
  delete p.cheat_sheet_append;
  const r = checkPackage(p, 1);
  assert.equal(r.ok, false);
});

test("long dashes and few multiple-choice questions are warnings, not errors", () => {
  const p = good();
  p.session.title = "Threads — part 1";
  p.questions = [p.questions[3], p.questions[3], p.questions[0]];
  const r = checkPackage(p, 1);
  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.equal(r.warnings.length, 2);
});

test("extractJson finds the object inside fences or extra text", () => {
  assert.deepEqual(extractJson('Here you go:\n```json\n{"a": 1}\n```\nDone'), { a: 1 });
  assert.deepEqual(extractJson('  {"b": [1, 2]} '), { b: [1, 2] });
  assert.throws(() => extractJson("no json here"), /לא נמצא/);
  assert.throws(() => extractJson("{bad json}"), /לא תקין/);
});

test("interactive blocks are counted, and unsafe or empty ones refused", () => {
  const p = good() as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
  p.cheat_sheet_append.sections[0].blocks = [
    { type: "widget", title: "fork", html: "<button>go</button><script>1</script>" },
  ];
  const ok = checkPackage(p, 1);
  assert.equal(ok.ok, true);
  if (ok.ok) assert.equal(ok.summary.widgets, 1);
  p.cheat_sheet_append.sections[0].blocks.push({ type: "widget", title: "bad", html: '<script src="https://evil.example/x.js"></script>' });
  p.cheat_sheet_append.sections[0].blocks.push({ type: "widget", title: "empty", html: "" });
  const bad = checkPackage(p, 1);
  assert.equal(bad.ok, false);
  if (!bad.ok) assert.equal(bad.errors.length, 2);
});

test("extractJson keeps code blocks inside the package", () => {
  const pkg = { a: "```tcl\nset x {1 2}\n```", b: "```json\n{\"y\": 1}\n```" };
  const json = JSON.stringify(pkg);
  assert.deepEqual(extractJson(json), pkg);
  assert.deepEqual(extractJson("Here it is:\n```json\n" + json + "\n```\nDone."), pkg);
});
