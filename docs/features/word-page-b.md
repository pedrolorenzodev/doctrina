# Word page, variant B «Por la pregunta»

Intent: the word page answers first what almost everyone who arrives asks («¿qué quiere decir acá?»), then, for a debated word, how each tradition reads it, the language data the readings use and what the first Christians wrote; the material for the Greek student (where, places, forms) follows. Decision: DECISIONS 2026-12-20 (evening). Proposal: https://claude.ai/artifact/7DGu5eCpD8NWvNVhni1oym, variant B; its generator (`build.py`, `content.js`, `demo.js`, `demo.css`, `doc.html`) lived in the proposal agent's scratchpad, not in the repo.

## Acceptance

- Order: title and facts (the «Viniste desde…» line grows when the source verse is one of the debated ones) → Qué significa → Cómo lo lee cada tradición → «Hermano» en la Biblia → Qué escribieron los primeros cristianos → Dónde aparece → Los lugares, uno por uno → Sus formas → En los Padres que cita Doctrina. The edge ruler lists the same order. The three debate sections exist only for a word with that content.
- «Qué significa» for a word with a study file: number, Spanish title, «Abbott-Smith» tag, AI summary, the example verse the lexicon gives for that sense in the reader's Spanish edition (Navarra in the private edition, RV1909 public; BSB in English), the places fold; the note says the summaries are AI drafts; «Ver la entrada original, en inglés» opens the entry with every abbreviation a button tied to its row in «Las abreviaturas de esta entrada» (hover, focus and tap mark both, 150 ms; a second tap clears; a row out of view comes in with a short scroll). Fold motion: height 380 ms and content from 8 px in 420 ms `ease-reveal`; closing fades 180 ms then height 380 ms.
- Words without a study file keep today's «Qué significa» (numbered English senses).
- Debate content (ἀδελφός): three readings with Lightfoot's names, five traditions in the glossary's pattern (quote, source, AI-translation mark, «no lo trata oficialmente»), the Baptist author marked as an author, «Lo que opina el léxico»; the language data (STEPBible counts computed from the site data, examples, Septuagint, Greek words for «primo» and «pariente»); the early Christians in date order, in a section of their own.
- ἄρτος (no debate): five senses split by the study file, sense 2's example chosen by Doctrina and said so.
- Converter: the NT examples of senses 1–3 of ἀδελφός under their own senses; Jn 7:10 and 20:17 in sense 4; «Lu 14:1» and the other non-standard NT references read; range references link to their first verse.
- Content lives in `apps/web/src/content/word-studies/` (one file per word, es and en, each quote with its source and edition); Navarra verse text is never stored, only references.

## Out of scope

Variants A and C; Pentecostal (the glossary has five traditions); summaries for words without a study file; the Fathers section's own content (still a TODO); loading the regenerated word data into Supabase (public site).

## Blocks

1. Converter fixes and regenerated `data/site/words` (local, outside git). 2. Section order and edge ruler. 3. «Qué significa» (summaries, examples, original entry with abbreviations). 4. Traditions section with the lexicon's opinion. 5. Language data. 6. Early Christians. 7. Arrival line. 8. ἄρτος check. 9. Verification.

## Verification

`npm run typecheck`, `npm run lint`, Prettier on the touched files, `npm run build`; e2e `apps/web/e2e/words-page-b.spec.ts` plus the existing words, glossary and reader-panel-words suites; pixels against the proposal's replica at 1440×900 and 390×844, light and dark, for ἀδελφός and ἄρτος; the private copy at 1440/1536/1600/1680/1728/768/390, light and dark.

## Results (2026-12-20 night; waiting for Pedro's visual approval, so this doc stays open)

- All blocks built. `npm run typecheck` green; `npm run lint` no errors in the repo's files (warnings only, existing); Prettier green on the touched files; `npm run build` green.
- e2e: `e2e/words-page-b.spec.ts` 22 tests (order and ruler, no debate sections elsewhere, senses and examples, the 20 verses with Jn 7:10 and 20:17, range links, jump links, abbreviations by pointer, keyboard and touch, fold frames, reduced motion, readings, language data, early Christians, arrival line, ἄρτος, English, no overflow 360–1728 light and dark), green with `--repeat-each=3`; with the words, glossary, reader-panel-words and verse-words-pin suites: 62 green.
- Pixels against the proposal's replica (each section aligned at its own top, threshold 40 a channel, Navarra edition): ἀδελφός 1440 light 0.31 % (dark 0.30 %), 390 light 0.78 % (dark 0.75 %); ἄρτος 1440 light and dark 0.00 %, 390 dark 0.05 %. What remains: the Calvin source's extra line (1.7 % of that section at 1440), the replica's frozen form-filter indicator, the original entry's extra «al.» button and Gentium Greek (1–2 px a row when open).
- Converter: references parsed 39,069 → 39,296; 110 entries changed; unread references 11 → 7 entries; `check_words.py` differs from the previous run only in the 10 John 6 definitions whose references were rewritten.
- Private site (`tools/private-update.sh` 6/6): `/es/palabras/G0080?from=Matt.13.55`, `/es/palabras/G0740`, `/en/words/G0080` at 1440/1536/1600/1680/1728/768/390, light and dark: 200, no overflow, no console errors, Navarra in the examples.
- Independent critique (Sonnet): matched the replica; fixed what it found (a tap's focus kept the row lit; the jump link rewrote the URL; Robertson without an edition); the rest is listed in DECISIONS as calls or flags.
