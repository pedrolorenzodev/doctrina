# Notes page (B2 «Nota aparte») and the reader's folder selector R1

Intent: one page with every note and highlight the reader saved (Bible and Fathers), grouped by book, with folders; and a folder selector in the reader's note editor. Briefs: `~/doctrina-research-prompts/notes-page-build.md` (2026-11-10/11) and `notes-page-build-v2.md` (2026-12-20, wins where they differ). Decisions: DECISIONS 2026-11-10 «Notes page: variant B2…», 2026-12-20 «Notes page built…».

Proposal: `docs/research/proposals/notes-page/index.html` (exported by Pedro; served locally, hash `#v=b2&data=rich&view=page&rd=r1&t=light`; «Hoy» is `view=today`, R1 is `view=reader&rd=r1`).

## Acceptance

- Route `/es/mis-notas`, `/en/my-notes`; tree entry «Mis notas» with the live count in «Consulta»; crumbs «Consulta / Mis notas y subrayados».
- B2 replicated; Pedro's corrections only: «Editar» and in-place edit, no colour legend on highlight items, R1 defaults to «Sin carpeta», more room above «Carpeta».
- Real data from `localStorage` (`doctrina-notes`, `doctrina-highlights`, new `doctrina-folders`); Bible and Fathers items.
- Verified at 360/390/768/1440 and 1536/1600/1680/1728, light and dark; e2e `apps/web/e2e/notes-page*.spec.ts`.

## Checklist (proposal → build)

Measured with `dump-ref.mjs` / `dump-mine.mjs` (same fixture: the proposal's sample data injected into `localStorage`; scripts in the session scratchpad). «=» means position, size and computed style equal (≤ 0.6 px).

| Element / state | Proposal | Build |
|---|---|---|
| Title, lede | 60/24 px Newsreader | = (width 992 vs 720: the site's `PageHeader` today; one line, same pixels) |
| Crumbs | invisible in the export (no entrance script) | visible, the site's `Breadcrumbs` |
| Segmented «Todo · Notas · Subrayados» with counts | `SegmentedFilter` | = (`flush`) |
| Search field, `/`, Esc clears | 340 × 40 | = |
| Five colour dots, pressed ring | 32 px | = (44 on touch) |
| «Ordenar Libro / Recientes» | toggles | = (Recientes really reorders: agent's call) |
| Status «n de N elementos» | 18 px line, empty when not filtering | = |
| Folder chips row, «+ Nueva» | scrolls sideways, fade right | = |
| Group heading per book, per Father work | 12.5 medium ink-3, 18/6 padding | = («Salmos»: the site's list name) |
| Note item: pen, place, translation, date-mark | | = |
| Note item: verse with marks · note box (`note-pair`) | 1fr / 1.2fr, gap 12/22; ≤ 720 one column, note first | = |
| Note box | card, 1 px rule, radius 8, 12/14 padding, body 18/1.55 | = (a real `textarea`; whitespace kept: `pre-wrap`) |
| Folder tags, «Agregar a carpeta» | | = |
| «Editar» (new) | — | after «Agregar a carpeta», same style |
| Highlight item: dots, place, translation, date, verse 17.5 | | = without the legend line (Pedro) |
| Colour filter: halo on the chosen colour, others at 45 % | | = |
| Cross-verse highlight «Juan 6:32-33» with small numbers | `span` field | grouped by same colour, next verse, saved within 1 s (agent's call) |
| Checklist «Guardar en carpetas» | 272 px, 200 ms in, options 20 ms apart, 120 ms out | = (`components/folder-menu.tsx`) |
| «Nueva» chip menu (radio) | | = |
| Empty after filter, «Quitar filtros» | | = |
| First visit (empty) | | = without a flash (`data-my-notes` set before paint) |
| List FLIP, ghosts, rise, height | `flipList` constants | the site's `flipList` |
| R1 «Carpeta» under the editor | 0 px above the label | 16 px above (`mt-4`), «Sin carpeta» by default |

## Agent's calls (to confirm)

1. Fathers' items come after the Bible, one group per work (short name from `names.json`), works in alphabetical order; the place is the work's short name and the paragraph («1 Clemente 1»); the edition where the Bible shows the translation («IA 2026», «Lightfoot 1890»).
2. A note on several verses shows each verse with its small number, like a cross-verse highlight; a note on the whole chapter or source shows only its box, full width.
3. «Recientes» sorts by the last date and repeats a group heading whenever the book changes.
4. An emptied note is deleted when the field loses focus, with the undo bar «Nota borrada.»; while typing, an empty text is not saved.
5. While a note is being edited its place in «Recientes» does not move.
6. The checklist and the chip menu follow their anchor when the page scrolls (the proposal's stayed fixed), and pressing their button again closes them.
7. R1 is single choice, as in the proposal: picking a folder replaces the note's folders; with several (made on the page) the button lists them.
8. «Se guardan en este navegador.» under the list (the proposal's text asks the page to warn about it).
9. The tree's count is the number of notes and appears after hydration.

## Verification (2026-12-20)

- Element by element (position, size, computed style) against the proposal with its own sample data: equal at 360, 390, 768, 1440, 1536, 1600, 1680, 1728, light and dark, except the listed differences.
- Pixels differing by > 40/channel in the main column (first 1344 px of the page): 1440 0.07 %, 768 0.09 %, 390 0.08 %, 360 0.10 %, 1536 0.06 %, 1600 0.06 %, 1680 0.06 %, 1728 0.05 % (dark the same); tree and top bar 0.00 %. States at 1440: colour filter 0.05 %, folder chip 0.06 %, search 0.05 %, checklist open 0.08 % (1728 dark 0.22 %, the pressed «Agregar a carpeta» in ink), first visit 0.00 % (390 dark 0.00 %). Reader panel above R1: 0.61 % (texture); R1 menu identical, 16 px lower.
- Below 1440 the meta row wraps one line more where «Editar» does not fit (+30 px on those items at 390): Pedro's addition.
- Motion: list FLIP 380 ms `ease-reveal` (height 380 after 180 when shrinking), monotonic with the CPU at 4×; folder menu 200 ms, options 40 + 20 ms steps, close 120 ms; note growth 380 ms, monotonic, interruptible (verifier: 17 intermediate frames, max step 6.5 px).
- Tests: `e2e/notes-page.spec.ts` (24 tests, also with `--repeat-each`), the reader, sidebar, passages, search and Fathers suites; `npm run verify`; a git-only copy built with `npm ci && npm run verify`; `tools/private-update.sh` self-tests and a Navarra note on the private copy («Ester 1:1b», «Hechos 8:1b», opening marks `v-1001`).
- Independent Sonnet verifier: 7 checks passed; its three findings (grey fill in the editing box, Escape with the search focused and a menu open, arrow keys in the menus) fixed and covered by the spec.

## Round 2 (2026-12-20, Pedro: rename and delete, quieter editing border)

- Pedro approved the ten agent's calls (DECISIONS «Notes page: Pedro approves…»).
- Built from the site's patterns: the pressed folder chip's chevron and `actions` menu (rename, «Borrar carpeta»), the shared hold-to-delete dialog for folders and notes, «Carpeta borrada.» / «Nota borrada.» with «Deshacer»; highlights are still removed in the reader (agent's call).
- Editing border: `ink-3` instead of the accent ring; contrast against the box 5.4:1 light, 5.6:1 dark; the item moves 0 px when focused (1440/1536/1728/390/360, light and dark).
- Tests: three new specs in `e2e/notes-page.spec.ts` (24 in total).

## State

Done; waiting for Pedro's visual approval. Next exact step: Pedro reviews `/es/mis-notas` and the reader's «Carpeta», then answers the agent's calls; after that this file closes (retro, DECISIONS).
