# Navarra commentary in the reader (variant A «Al costado», resizable)

Intent: in the private edition, show which verses carry a comment of the Biblia de Navarra and read it beside the text in the side panel (half sheet on a phone). Decision: DECISIONS 2026-12-20 (evening). Proposal: https://claude.ai/artifact/FT14quzBortEPYr6wfYJwi, variant A; its generator and pages (spec, `demo.js`, `demo.css`, `data.py`) were in the proposal agent's scratchpad, not in the repo.

## Acceptance

- Only in the private edition (the Spanish edition's `<edition>.notes.json` present) and only while that edition is the first translation; nothing in the public build, nothing in the payload when the file is absent.
- Data: notes joined and cleaned as the proposal's `data.py` (`runs`), sorted by anchor then wider first; delivered per chapter inside the reader's chapter payload (median ≈ 6 KB, max ≈ 23 KB), never the 14.7 MB file.
- Marks: «Comentario» + `book-open` in the line under a section heading, before the parallels with the `date-mark` bar; the book alone in the pen's slot next to a verse (number, book, pen; first line 46 px in when both). Range bar 2 px `cite` on hover/focus/open (240 ms `ease-reveal`, 20 ms a verse, max 8; out 150 ms). Marks fade in 200 ms.
- Panel: reference title; «Comentario de la Biblia de Navarra»; section title; text (Source Serif 300 17/1.6 `ink-2`, paragraphs .55em, real italic face); «Otros comentarios de este pasaje» (outer → inner); «Comentario anterior / siguiente» within the chapter. Switch: out 140 ms `ease-exit` 16 px, in 260 ms `ease-reveal` from the other side. In-comment same-chapter references are `link-cite` and land on the verses with the arrival mark.
- Follows the reading: open panel, none of the comment's verses or its heading visible, 150 ms still → the innermost anchored comment covering the verse at 35 % of the visible height; fade 80 out / 160 in. Overview comments are not followed.
- Keyboard: Tab reaches each mark (`aria-label` «Comentario a …», `aria-expanded`); Enter/Space opens, focus enters the panel when opened by keyboard; Esc or × closes and focus returns to the mark; touching the open mark closes.
- User note cards hidden while the panel is open; the verse panel and «Tus notas» close it and it closes them.
- Resizable edge (Pedro's addition, ≥ 1280 only): drag the panel's left edge; min 380; max from the layout (see DECISIONS); CSS variable written in `requestAnimationFrame`, pointer capture, no selection; `role="separator"` with values, arrows ±16 (Shift ±64), Home/End, double-click resets; stored in `doctrina-commentary-width` and clamped on load, on resize, tree, second translation, text size and measure changes.

## Out of scope

Variants B and C; comments in the passage stack and the lookup view (`passage` mode); links to other chapters inside a comment; following across chapters.

## Blocks

1. Data + delivery in the chapter payload. 2. Marks + range bar. 3. Panel content and navigation. 4. Follow the reading. 5. Phone half sheet. 6. Resizable edge. 7. Verification (pixels against the proposal, frames, private copy).

## Verification

`npm run verify`; e2e `apps/web/e2e/reader-commentary*.spec.ts` run against a build with the test fixture (`apps/web/e2e/fixtures/commentary/`, invented text) and `reader-commentary-public.spec.ts` against the normal build; pixel comparison with the proposal's replica at 1440×900 and 390×844, light and dark; per-frame drag timings at 1440/1536/1728, tree open and closed, two translations; the private copy at 1440/1536/1600/1680/1728/768/390.

## Results (2026-12-20 night; waiting for Pedro's visual approval, so this doc stays open)

- All blocks built. `npm run typecheck`, `npm run lint` (with the core tests) and Prettier on the touched files green; `npm run build` green. The repo-wide `format:check` fails only on three files of the mobile session (`apps/mobile/assets/data/*`, `packages/core/test/parse-label.test.mjs`).
- e2e: `npm run e2e:commentary -w @doctrina/web` 23 tests (marks, range bar, panel, switch frames, related rows, links, keyboard, note cards, verse panel, follow, phone sheet, reduced motion, width by pointer/keys/double-click, clamps, persistence, side by side, text size, hover look, below 1280, widening keeps the comment), green with `--repeat-each=2`; the main reader suites (`reader-*`, `passage-stack`, `notes-page`, 389 tests, the public spec included) green except 3 load flakes that pass alone and the WebKit test (WebKit not installed here).
- Pixels against the proposal's replica (same steps both sides; 1440 without the sidebar; threshold 40 a channel): 1440 light/dark: start 1.5 %, open 2.8 %, switch 1.6 %, close 1.5 %; 390: open and switch 0.9 %, close 1.7–1.9 %, start 5.5 % (the whole column 1 px lower before anything opens). What remains: 1 px line offsets and the real italic face's line breaks.
- Drag on the private site (`biblia.elpepo.dev`, 25 px pointer steps, 600 px out and 450 back): median frame 16.7 ms and p95 ≤ 16.8 ms at 1440/1536/1728, tree open and closed, one or two translations; one 33 ms frame in one 1440 run; no long animation frames; no overflow.
- Private site at 1440/1536/1600/1680/1728/768/390, light and dark: no console errors, no horizontal overflow; `tools/private-update.sh` 6/6.
- Independent critique (Sonnet): everything matched except one defect, fixed: widening the panel let the follow rule swap the comment (GOTCHAS «Resizing the panel must not look like reading»).
