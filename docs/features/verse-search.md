# Search inside the Bible text (⌘K)

Status: built and live on both sites, 2026-12-30; waiting for Pedro's review. Numbers and the agent's calls: DECISIONS 2026-12-30.

## Intent

Pedro, 2026-12-30: «yo ahora mismo quería buscar un versículo que sé que dice algo como "we all stumble in many ways" […] no sé la cita, ni el libro, ni el capítulo». The person remembers some words, possibly wrong, possibly from another translation or language, and wants the verse. Success is **the right verse among the first three rows, while still typing**.

His example shows why one translation is not enough: James 3:2 is «in many ways» only in the BSB; the WEB has «in many things», the KJV and the DRA «we offend», the RV1909 «ofendemos».

## Decided by Pedro (2026-12-30)

1. Every translation is searched at once; a verse appears **once**, with the text that matches best and its translation's name. If several match equally, the one being read wins. Opening it switches the reader to that translation.
2. Words **and** meaning: typos, unfinished words, word forms, extra or wrong words; plus a separate group «Parecidos por significado» from a free model on the Mac (Hugging Face, about 120 MB, approved).
3. Place by what is typed: a phrase puts the verses first; a word that is the title of something on the site puts that first. Built straight away with the existing row style, no Artifact.
4. Published on both sites (`biblia.elpepo.dev`, which he uses, and `doctrina.elpepo.dev`), **only this feature**, over what each one already serves.

## How people will use it

| # | What they do | Example | What must happen |
|---|---|---|---|
| U1 | Remember part of a sentence | `we all stumble in many ways` | Jas 3:2 first, BSB |
| U2 | One rare word | `stumble`, `tropezar` | every verse with the word or a form of it, closest first; all reachable |
| U3 | One very common word | `amor`, `lord` | instant, not a wall: a few rows and the total |
| U4 | Another translation's words | `we offend in many things` | Jas 3:2 in the KJV or DRA |
| U5 | The other language than the site's | English phrase on `/es` | works, no switch to touch |
| U6 | Typos, no accents, capitals | `todo lo puedo en cristo q me fortalese` | Phil 4:13 |
| U7 | Wrong, missing or swapped words | `god so loved world gave his son` | John 3:16 |
| U8 | Still typing the last word | `the lord is my shep` | Ps 23:1 |
| U9 | Exact phrase on purpose | `"kingdom of heaven"` | only verses with those words in a row |
| U10 | Words plus the book | `santiago lengua`, `romans faith` | verses of that book first |
| U11 | Paste a whole verse, or two together | a paragraph from a chat | the verse(s) first, never an error |
| U12 | Only the idea | `todos nos equivocamos` | in «Parecidos por significado» |
| U13 | A reference | `Mateo 16:18` | today's lookup, untouched; no verse search |
| U14 | A site word | `eucaristía`, `Ignacio` | site results first, verses after |
| U15 | «Buscar» from words selected in the reader | selection text | same box, same results |
| U16 | Phone, slow network, server asleep | tunnel latency | rows never jump under the finger; Enter never opens something not seen |
| U17 | Keyboard only, screen reader | arrows, Enter | as today; the count is announced |

## Design

- **Engine** `packages/core/src/bible-search/` (no framework, no Node API, so the app can use it): folds case and accents, weighs words by rarity, accepts forms, prefixes and typos at a lower score, rewards the phrase and the order. An index per edition in memory: about 1 s to build and 17 MB for five editions (measured).
- **One row per verse.** Same language: the same place in two editions is one verse, except where the editions number differently (Vulgate and Navarra Psalms and a few chapters); there, nearby places are one verse only if their words agree. No table of equivalences, so it does not depend on the uncommitted numbering work of 24/12.
- **Server** `apps/web/src/content/verse-search/` and `GET /api/verse-search?q=&lang=&edition=&offset=&limit=&mode=words|meaning`, answering `VerseSearchResponse`. Local corpus only; without it (CI, Vercel) it answers empty and the box works as today. The private edition's text is read by the private copy only.
- **Meaning**: `paraphrase-multilingual-MiniLM-L12-v2` (Apache-2.0, int8, 118 MB; it replaced `multilingual-e5-small`, which found 44 % of the paraphrases in the first three against 64 % on the same test) with vectors computed ahead per edition in `data/corpus/bibles/<edition>.vectors.bin`, so the Navarra's stay out of the public copy by the existing exclusion. Missing model or vectors: the group does not appear.
- **Box**: verses arrive after the site's results. Rules: the previous verses stay until the new ones arrive; the row the person chose stays chosen; Enter while the first answer is pending waits for it. Order: lookup rows; then site results if one title holds every typed word, else verses; meaning last. Five verses and «Ver más», then 20 at a time.

## Out of scope

The app's own search (it has one; the engine is ready for it), Fathers' texts, Greek and Hebrew, filters by book or testament, a results page of its own.

## Checks

1. `packages/core/test/bible-search.test.mjs`: every use above against real editions when the corpus exists, small fixtures otherwise.
2. A measured set of at least 80 remembered phrases (es and en): share with the right verse first and in the first three; time per query.
3. `apps/web/e2e/verse-search.spec.ts`; the existing search specs unchanged and green.
4. Private text: the public copy has no Navarra words, vectors or rows; the private API answers 404 without the cookie.
5. Pedro's own examples on both live sites.

## Plan (/plan-run, 2026-12-30)

- Type: new (feature build in blocks); Pedro approved launching any number of agents and working without him.
- Setup, at the same time, disjoint files:

| Role | Writes |
|---|---|
| A engine | `packages/core/src/bible-search/*` except `types.ts` and `response.ts`, `packages/core/test/bible-search*.mjs`, `tools/verse-search-eval*` |
| B meaning | `apps/web/src/content/verse-meaning/*`, `data/scripts/verse-vectors.mjs`, `data/models/`, dependencies |
| C box | `apps/web/src/features/shell/*`, `apps/web/src/content/verse-search/*`, `apps/web/src/app/api/verse-search/*`, `apps/web/src/content/ui-text/verse-search.ts`, `layout.tsx`, `apps/web/e2e/verse-search.spec.ts` |
| Coordinator | contracts, docs, integration, deploys |
| Verifier (after) | reads only |
