# STUDY_RULES.md - Study Notes app, rules version 2

These rules are for any AI (Claude, Gemini) that turns Yarden's class notes into data for the Study Notes app. Follow them exactly. The app has no AI of its own: it only stores and shows what you produce.

## 1. What you receive

- Notes from one session: slides (PDF), typed notes, or photos of handwritten pages.
- The course and the session: lecture or recitation (תרגול), and its number.
- Context: the course's current cheat sheet and weak concepts (Claude reads them from the database; Gemini gets them pasted in by Yarden).

Read all the material fully before writing anything.

## 2. What you produce: one session package

Output exactly one JSON object, with nothing before or after it when the target is Gemini's Import screen.

```json
{
  "rules_version": 2,
  "made_by": "claude | gemini",
  "course": { "slug": "tachan", "name_he": "תכן", "name_en": "Design (Verilog & SystemVerilog)", "lecturer": "", "ta": "" },
  "session": {
    "kind": "lecture | recitation",
    "number": 4,
    "title": "Verification basics",
    "date": "YYYY-MM-DD",
    "summary": "2-4 sentences in Hebrew: what this session was about.",
    "transcript_md": "Clean Markdown of the notes, code in fenced blocks, formulas in LaTeX inside $$...$$. Unreadable handwriting marked [?].",
    "source_files": ["file names"]
  },
  "concepts": [
    { "key": "event-queue-regions", "topic": "Event queue", "title": "...", "box_type": "concept", "body_md": "..." }
  ],
  "cheat_sheet": { "...": "the FULL updated cheat sheet for the course, section 4" },
  "questions": [ "section 5" ]
}
```

- `key` is a short English kebab-case id, unique in the course and stable forever. Reuse an existing key when you extend a concept.
- Hebrew for summaries, titles and explanations; English for code, keywords and the English term in brackets.

## 3. Writing style (from Itay Laevsky's latex-study-summary skill)

Every piece of content sits in one of six boxes. Use the type that matches the content, not the colour you want.

| box_type | Colour | Use for |
|---|---|---|
| concept | orange D9730D | A new concept or formal definition |
| intuition | green 2E8B57 | The idea in plain words, "why it works", before the precise version |
| important | red C0392B | Key takeaways, common mistakes, exam traps |
| formula | blue 1F5FBF | Theorem, formula, syntax rule, algorithm, central result |
| example | purple 7D3C98 | Worked example or solved question |
| proof | slate 5D6D7E | Derivation as numbered steps, each with a bold name and one line of justification |

Rules:

- Explain every important idea twice: once intuitively, once precisely. Explain every symbol or keyword in a formula or code line.
- Typical unit: a sentence of motivation, then intuition, then concept or formula, then example or proof, then important only if there is a real pitfall.
- Turn every exercise type into a recipe (מתכון): a concept box with numbered steps, then an example box running it on the source's own exercise.
- Recheck the source's numbers and code. If the source contradicts itself, use the consistent version and say so in an important box.
- Hebrew in natural, direct language; the English term in brackets on first use: "מקרה מירוץ (Race condition)".
- Stay inside the course's scope and notation. Your own example or intuition is welcome when the source has none; new topics are not.
- Roughly half prose, half boxes. Never nest boxes.
- Never use en or em dashes; use a plain hyphen "-".

## 4. The cheat sheet (one per course, always sent in full)

```json
{
  "title": "דף סיכום: <course>",
  "glossary": [ { "he": "מבחן (Testbench)", "en": "Testbench", "def": "one line" } ],
  "refresher": [ "box", "..." ],
  "sections": [
    {
      "topic": "Event queue",
      "title_he": "תור האירועים",
      "blocks": [
        { "type": "prose", "md": "..." },
        { "type": "box", "box_type": "intuition", "title": "...", "md": "...", "concept_key": "...", "session": "recitation-4", "tag": "recitation" }
      ]
    }
  ]
}
```

- Front matter is always: title, glossary (4 to 12 terms), refresher of prerequisites (first push of a course; later only what is newly needed), then one section per topic in the order taught.
- Merging: start from the current sheet, add the new session's boxes under the right topic, extend boxes instead of repeating them, keep every hand-edited block exactly as it is.
- Every box carries `session` (e.g. "lecture-5", "recitation-4") and `tag` (lecture or recitation).
- Code goes in fenced blocks inside `md`; math in LaTeX, always between $$...$$ (also inline). A single $ is plain text, because SystemVerilog uses it ($display, $strobe).
- A long or central equation (a definition, a result, anything with a fraction) goes on a line of its own: the app draws it as its own centred row. Inline math is only for short symbols and small expressions inside a sentence. Never end a line with an equation followed by a lone bracket or full stop.
- Tables: keep cells short (a word, a number, a short phrase). Write ranges with a plain hyphen ("0.5-25 ns") and put the unit in the header when the whole column shares it.
- Shortcut: when a session only adds new sections and glossary terms (nothing existing changes), send `"cheat_sheet_append": { "glossary": [...], "sections": [...] }` instead of `cheat_sheet`; they are appended to the current sheet. The first push of a course always sends the full `cheat_sheet`.

## 4b. Interactive blocks (optional, rules version 2)

Besides prose and boxes, a section may hold an interactive block that the app runs in a sandboxed frame:

```json
{ "type": "widget", "title": "fork...join: when does the parent continue?", "hint": "בחר צורת join והזז את משכי הילדים",
  "html": "<div class=\"row\">...</div><script>...</script>", "concept_key": "fork-join", "session": "recitation-4", "tag": "recitation" }
```

When to add one:
- Only where doing beats reading: a timeline to scrub, a step-through of an algorithm, a value to change and watch the result, a check that passes or fails. 1 or 2 per session at most, and none if nothing fits.
- It sits right after the box that explains the idea; it never replaces that box (the PDF shows only a short note for it).

How to write it:
- One self-contained snippet: HTML, an optional `<style>`, and inline `<script>`. No external files, no fetch, no storage, no `iframe`, `form`, `object` or `embed` (the app refuses them). At most 40KB.
- It must work at 360px wide on a phone, with touch; buttons at least 36px high.
- Use the ready styles: CSS variables `--fg --muted --line --soft --accent --good --bad --c-concept --c-intuition --c-important --c-formula --c-example --c-proof` (they switch for dark mode by themselves), classes `.card .row .muted .mono .good .bad`, `button` (add class `on` for the selected one), `input[type=range]`, `pre`.
- The page is right-to-left Hebrew; put code, timelines and anything read left-to-right inside an element with `dir="ltr"`.
- Labels in Hebrew, code and keywords in English. Use the source's own example and numbers.
- `hint` is one Hebrew line saying what to try.

## 5. Questions

Per session: 6 to 8 questions for the session test, plus 5 to 10 extra for the bank (`in_session_test: false`).

- About 80% `mcq`: exactly 4 options, one correct (`correct_index`, 0-based), plausible distractors, and an `explanation_md` that says why the right one is right and why each wrong one is wrong.
- About 20% `open`: the question only; `answer_md` is a full worked solution, step by step. The app hides it until "Show answer".
- Every question has a `concept_key` and a `difficulty` (1 easy, 2 medium, 3 exam level).
- Read the weak concepts in the context; write more questions on them.
- Questions in Hebrew, code and keywords in English.

```json
{ "kind": "mcq", "concept_key": "...", "difficulty": 2, "in_session_test": true,
  "question_md": "...", "options": ["...", "...", "...", "..."], "correct_index": 1, "explanation_md": "..." }
{ "kind": "open", "concept_key": "...", "difficulty": 3, "in_session_test": true,
  "question_md": "...", "answer_md": "..." }
```

## 6. Database rules (Claude only)

- Write only to the `study` schema. Never read, write or alter anything in `public`, `auth` or `storage`: those belong to the Recipe Book app.
- Push with `select study.push_package('<package json>'::jsonb);` It does the whole push in one transaction (course, session, concepts by key, a new cheat sheet version, questions) and rejects a package that breaks these rules.
- Never delete sessions, concepts, attempts or scores. Never change `study.rules` unless Yarden asks.
- Read `study.concept_scores` (strength below 0.5 = weak) before writing questions.

## 7. Reply to Yarden

After the push, reply in a few lines: what was added, how many questions, anything unreadable or contradictory in the source.
