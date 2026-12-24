# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

# Study Notes (סיכומים)

Yarden's study app. He uploads the notes of each university lecture or recitation to Claude (or Gemini). The AI writes a transcript, a cheat sheet in the style of Itay Laevsky's latex-study-summary skill, and practice questions, and pushes them into the database. **The app has no AI of its own: it only holds, shows and runs what the AI pushed.**

- Repo: yardenraz1-debug/study-notes
- Design doc: "Study Notes App - Design" (https://claude.ai/artifact/UCaqrSRERoxRbegSmYuy5M)
- The rules every AI follows: `STUDY_RULES.md`, stored in the database (table `study.rules`). The copy in this repo is for reading; the database copy is the one that counts.

## Rules

- UI is Hebrew, right-to-left. Yarden uses an Android phone; the app is an installable web app (PWA).
- Free plans only. Nothing paid beyond Google Drive and Claude. Ask before adding any service that could cost money.
- Never ask Yarden to paste keys, passwords or secrets into the chat. Walk him through entering them in Vercel or Supabase himself.
- Work one phase at a time. At the end of each phase, stop and explain how to test it on his phone.
- Run type check, lint, tests and build before every commit.
- Write explanations in plain, simple language. Never use en or em dashes; use only the plain hyphen "-".
- Code comments and commit messages in plain English; user-facing strings in Hebrew.

## Data

- Supabase free plan allows 2 projects and both are used, so this app lives in the **Recipe Book** project (`recipe-book`, id `yxtesbwgahogecdfxrrs`) as a separate schema `study`. **Never touch the `public`, `auth` or `storage` schemas**: they belong to Recipe Book.
- Tables: `rules`, `courses`, `sessions`, `concepts`, `cheat_sheets` (versioned JSON), `questions`, `attempts`, `concept_scores`. Schema in `supabase/migrations/`.
- RLS is on with no policies; only the server (secret key, `service_role`) reads and writes. The `study` schema must be in Supabase's Data API "Exposed schemas" for supabase-js to reach it.
- Every push goes through the database function `study.push_package(pkg jsonb)`: one transaction, rejects bad packages. The Import screen (`/api/import`) calls the same function after checking the package with `src/lib/pkg.ts`.
- Cheat sheet versions: every change is a new row in `cheat_sheets` (never updated in place). Hand edits (`/api/sheet/[slug]/edit`, made_by `yarden`) mark the block `hand_edited: true`; the rules tell the AI to keep those blocks when merging. Undo (`/restore`) copies an old version as a new one (made_by `restore-N`). Saves refuse with 409 if a newer version appeared meanwhile.
- LaTeX export (`src/lib/latex/`): `preamble.ts` is Itay's preamble verbatim (author macros say Yarden Raz; code font added in section 7). `md2tex.ts` turns the AI's markdown into LaTeX, `sheet2tex.ts` builds the document in his fixed order. Tested by compiling with LuaLaTeX (needs `texlive-luatex`). Known right-to-left rule: a plain-text word starting with `$` is wrapped in `\en{}`, or the `$` lands on the wrong side in Hebrew lines. The export screen opens the file in Overleaf (free, LuaLaTeX) or downloads it.
- Tests (`/c/[slug]/test`, `?s=<session>` for one session): `src/lib/quiz.ts` picks review questions (10: ~70% from the 2 newest sessions, weak concepts up to 3x as likely) and shuffles options. A finished test goes to `study.record_attempt` (migration 003), which saves the attempt and moves each concept's strength 30% toward the result (start 0.5, weak below 0.5) in one transaction.
- Reminder: Web Push like Recipe Book (VAPID keys made by the server, stored in `study.settings`; subscriptions in `study.push_subscriptions`; `public/sw.js` handles push only). Vercel Cron `/api/cron/daily` at 17:00 UTC sends it if no test was taken today (Israel time). Hobby cron may run any time within that hour.
- Backup: `/api/backup/export` (Bearer `BACKUP_TOKEN`) returns all study tables as JSON; `backup/apps-script.gs` in Yarden's Drive saves it weekly. Setup in `backup/README.md`.
- Interactive blocks: sheet block `type: "widget"` with raw HTML, run in `<iframe sandbox="allow-scripts">` with a strict CSP (`src/lib/widget.ts`, `WidgetFrame.tsx`). `checkPackage` refuses external URLs, iframes, forms and anything over 40 KB. Hand edits of a widget edit its HTML. Rules section 4b; rules are at version 2, so packages must say `"rules_version": 2`.
- Mastery ring = average strength of tested concepts only (`quiz.ts` `mastery`). Test options are shuffled with `seeded()` from the question ids so server and phone render the same order.
- Hebrew/English text fixes (`src/lib/mdBidi.ts`, rehype plugin `rehypeStudyText` in `Md.tsx`, before KaTeX; `BidiText` for plain titles): English runs and number ranges in `<bdi dir="ltr">` (a leading `<`, `>` or `~` stays with its number); inline equations that sit alone on a line, are wide (`DISPLAY_WIDTH`) or are a fraction with `=` become display math, and display math wider than a phone is split into aligned rows at top-level `+`/`-` (`splitWide`); short inline math is glued to its brackets and punctuation (`.nobr`). `splitWide` only cuts at a real top-level `+`/`-` (not `x^-`) and checks the result with KaTeX, falling back to the original.
- No sideways scrolling (`src/components/FitContent.tsx`, client, wraps every `Md`): after load and on width change, a display equation too wide is drawn smaller (down to 55%; only below that may it scroll), and a table wider than the phone gets class `stacked`: one card per row, each value next to its column name (`data-label` and a `span.cell` wrapper added in `mdBidi.ts`). Tables never cut words.
- Original PDFs (`study.session_files`, migration 004): shown on the session page and drawn in the app by pdf.js (`PdfViewer.tsx`, route `/s/[id]/pdf/[file]`), because Android can't show a PDF in a frame. Never commit a PDF: the repo is public. To add one (up to 4 MB): insert a row with `session_id, name, bytes, sha256` (SQL), then `curl -X PUT --data-binary @file.pdf <app>/api/files/<id>`; only the exact registered bytes are accepted, once. PDFs are not in the weekly backup.
- Math in markdown is `$$...$$` only (`remark-math` with `singleDollarTextMath: false`), because SystemVerilog code uses `$display` and the like.

## Stack

- Next.js 16 + TypeScript + Tailwind 4. No `cacheComponents`; data pages use `export const dynamic = "force-dynamic"`. Read `node_modules/next/dist/docs/` before writing Next code.
- Markdown: react-markdown, remark-gfm, remark-math, rehype-katex.
- Look: Itay's palette (navy `#1f3a5f` headings; box colours in `src/lib/types.ts` `BOX_META` and `globals.css`), Noto Sans Hebrew.

## Commands

```bash
npm install
npm run dev
npx tsc --noEmit
npm run lint
npm test          # tsx --test tests/*.test.ts (no network, no database)
npm run build
```

## Phases

1. Database, rules, skill (done: Lessons 4 and 5 of תכן pushed from Claude).
2. App core and Import: home, course, session, cheat sheet view, Import, copy rules / AI context (done).
3. Cheat sheets: versions and undo, hand edits, LaTeX/PDF export (done).
4. Tests: multiple choice and show-answer questions, review tests, strength scores, daily reminder, weekly Drive backup (done).
5. Interactive blocks and visual polish: widgets in sheets, rings, loading skeletons, Vercel region icn1 next to the database (done).

## Environment variables

`SUPABASE_URL` and `SUPABASE_SECRET_KEY` (the same values as the recipe-book Vercel project) are required. Optional: `BACKUP_TOKEN` (weekly Drive backup), `CRON_SECRET` (protects the daily cron).
