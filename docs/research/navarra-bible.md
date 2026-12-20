# Biblia de Navarra in Doctrina: research for agents

Written 2026-12-19 by the agent, at Pedro's request («investigar COMO podemos colocar toda esta traducción en Doctrina»). For agents only: dense, sourced, with every fact marked **verified** (read at the source on 2026-12-19) or **unverified / from memory**. Nothing here is decided. Pedro's answers that frame it are in §1; open decisions are in §9.

This repo is public on GitHub (DECISIONS, entry with «github.com/pedrolorenzodev/doctrina is public»). This file is safe to publish only because it holds no Navarra text: never paste the Bible's text or notes into any tracked file. Quotes here are kept under a dozen words.

## 1. What Pedro asked and answered (2026-12-19)

- Goal: the Sagrada Biblia de la Universidad de Navarra («Biblia de Navarra») as another Spanish translation to read the whole Bible in Doctrina.
- Audience: **only Pedro and people close to him** (not the public site, not only local).
- Content wanted: **biblical text + notes/commentary**. Introductions to books were not chosen.
- Routes Pedro asked to research: **official digital sources** and **using the Internet Archive copy** (the one he reads at https://archive.org/details/sagrada-biblia-navarra). Not chosen: asking EUNSA for permission; «the reader brings their own copy».
- Related, paused idea: ROADMAP «Private edition with extra translations for one friend» (2026-11-27, paused by Pedro «por ahora no continuemos esto»). Its proposed shape (second server on the Mac behind its own tunnel hostname, invite token in a cookie, 404 otherwise, texts in a git-ignored folder, never in Supabase) is the natural home for Navarra.

## 2. The work and who owns it

- Translation from Hebrew/Greek with commentary by the Faculty of Theology, University of Navarra, commissioned in 1971; print in five volumes, EUNSA, Pamplona, 1997–2004. Source: [unav.edu, Biblia y Santos Evangelios](https://www.unav.edu/web/facultad-de-teologia/profesores-e-investigacion/biblia-y-santos-evangelios) (verified), [Wikipedia, Bible of Navarra](https://en.wikipedia.org/wiki/Bible_of_Navarra) (verified, secondary).
- Copyright page of the digital edition (verified, read in the Archive OCR): «Copyright 1997-2016. Facultad de Teología. Universidad de Navarra / Ediciones Universidad de Navarra, S.A. (EUNSA)», ISBN 9788431355623, editorial board led by José María Casciaro, approved by the Spanish Episcopal Conference's Permanent Commission (1995–2002).
- Term: in force for decades. Argentina, Ley 11.723 art. 5 (life + 70) and Spain the same order of magnitude; a 1997–2016 collective work cannot be in the public domain in either country (verified art. 5 text at [argentina.gob.ar](https://www.argentina.gob.ar/normativa/nacional/ley-11723-42755/actualizacion); the collective-work rules were not checked).
- Other editions (not the target): one-volume «Biblia de Navarra» co-published by Midwest Theological Forum (US) and EUNSA, 2008, 1,944 pages ([Logos 248324](https://www.logos.com/product/248324/biblia-de-navarra), verified). Its notes are probably shorter than the five-volume set (unverified). English «Navarre Bible» (Four Courts / Scepter) is a different product.

## 3. The Internet Archive copy (verified 2026-12-19)

Item `sagrada-biblia-navarra`, metadata from `https://archive.org/metadata/sagrada-biblia-navarra`:

- Uploaded 2022-11-02 by a user account (libroscatolicos2020), collection `folkscanomy`, title «Sagrada Biblia Navarra», date 2016.
- **It is the official EUNSA ebook of 2016, Spain edition**: same ISBN 9788431355623 as the Google Play listing (§4), same «Diseño y realización de la edición digital: Guillermo Sanz» line, same internal «Volver a…» back-links of the ebook.
- The uploader set `licenseurl` to the **Public Domain Mark 1.0. That mark is false** (§2). Archive marks it «checked for malware» only; no rights review.
- How it was made (corrected 2026-12-19 after downloading it): the original PDF is a **calibre render of the EPUB with the ebook's real text layer** (10,513 pages, embedded Georgia/Arial fonts, internal links kept). Archive's derived files (`_djvu.txt`, `_hocr.html`, the JP2 images) come from its own Tesseract 5.2.0 run and are not needed.
- Files: `Sagrada Biblia Navarra.pdf` (34.7 MB, derived text PDF), `_djvu.txt` (12.8 MB plain OCR text), `_hocr.html` (312 MB, OCR with word bounding boxes), `_chocr.html.gz` (166 MB, character-level OCR), `_djvu.xml` (171 MB), `_jp2.zip` (4.1 GB, page images), page index. Nothing was downloaded; the text was read in the browser pane from `https://archive.org/stream/sagrada-biblia-navarra/Sagrada%20Biblia%20Navarra_djvu.txt`.

### 3.1 What the OCR text looks like (measured in the browser)

- Order (approximate character offsets in the 12.8 MB text): front matter and the quick index, then the **biblical text of all books** with section headings; **general and book introductions** around offset 2.0 M («PRESENTACIÓN», intros, chronology); the **commentary** from about 6.3 M to near the end; at the very end, «Referencias al Antiguo Testamento» lists (420 of them) and appendices.
- **Notes are cleanly delimited**: each starts with a line `COMENTARIO` followed by a reference line (`Gn 1,1`, `Gn 1,3-5`, `Ap 22,17-21`) and ends with `Volver a <ref>`. A regex for `COMENTARIO\n<book> <ch>,` matched **4,260 notes** across all 73 books, deuterocanon included (Tb, Jdt, 1–2 M, Sb, Si, Ba). Psalms alone have ~754. Book abbreviations carry OCR noise (`1t`, `JOS`, `EZ`, `Le`, `1R` vs `1 R`): normalise with a table, never trust the raw string.
- Footnote markers inside the introductions come out as `?!`, `?`, `?*`; endnotes of the introductions are kept as one dense paragraph.
- **The weak point is the verse numbers.** In the biblical text the superscript verse numbers are mostly misread: `?`, `*`, `£`, `'`, `“`, `**`, `'?`, or glued to the word. Chapter openings come out as a big numeral plus the book abbreviation from the margin (`1 … Gn`). Section headings («Relato de la creación», «Creación de Adán») and dialogue dashes survive well. Body words look accurate in the samples read (Gn 1–2, Gn 1 commentary, Mc/Lc lists); no full error rate was measured.

## 4. Official digital sources (what exists, what it allows)

| Source | What it has | Verified | Use for Doctrina |
|---|---|---|---|
| EUNSA ebook, Spain edition, ISBN 9788431355623, Google Play `T-kiDQAAQBAJ` | full text + full commentary, 6,612 pages, 14 Oct 2016 | yes: listing says «Este contenido está protegido por DRM», ARS 5.150 on 2026-12-19 | reading licence only. DRM: no extraction (§6) |
| EUNSA ebook, Latin American edition, ISBN 9788431355630, Google Play `oqgkDQAAQBAJ` | same, LatAm edition | yes, also DRM | same |
| Same ebooks on Apple Books and Kindle; launch price 2,99 € | same | price from unav.edu (verified); DRM on those stores not checked | same |
| «Santos Evangelios», free ebook (Faculty + EUNSA) | four Gospels, 443 comments, two maps | yes (unav.edu) | free to download ≠ licence to republish |
| Audiobook, ~100 h, 29,99 € on EUNSA | text read aloud + book intros | yes (unav.edu) | none |
| Logos 248324 «Biblia de Navarra» | one-volume MTF/EUNSA 2008 edition, $24.99 | yes (page read); notes not stated | inside Logos only |
| Accordance «Spanish Navarra Bible with Notes» (Midwest Theological Forum), module + «NAVARRA Notes» | text + notes, intros missing per a 2015 forum thread | partly: product page returned 403, facts from search snippets | inside Accordance only |
| YouVersion / bible.com | not found | **no**: bible.com refused connections from this machine (TLS error in curl and the browser pane); web searches never showed Navarra there | if it were there, the YouVersion Platform API (App Key, per-publisher opt-in) is the only legal API route to try |
| API.Bible, Bible Brain, find.bible | not found | no direct check; the 2026-11-27 research found none of the extra Catholic Bibles there | none known |
| EUNSA product pages | `http://www.eunsa.es/biblia-digital-universidad-navarra/`, `https://www.eunsa.es/libro/biblia-universidad-de-navarra-audiolibro_119185/` | links from unav.edu, not opened | for the permission route |

Conclusion: **no official source licenses the text for use in another app or site.** Every official channel is a reading licence inside a vendor's app (Play Books, Apple Books, Kindle, Logos, Accordance), with DRM or closed formats. The YouVersion check is the one loose end: confirm with an App Key or from another network.

## 5. Legal frame (not legal advice; the agent is not a lawyer)

Pedro lives and serves the site from Argentina; the rights holder is Spanish. Both laws matter.

- **Argentina, Ley 11.723** (verified text, [argentina.gob.ar](https://www.argentina.gob.ar/normativa/nacional/ley-11723-42755/actualizacion)): art. 2 gives the author the right to «reproducirla en cualquier forma»; art. 72 a) punishes whoever «reproduzca por cualquier medio o instrumento» a published work without authorisation (penalty of art. 172 of the Criminal Code via art. 71). **The law has no general private-copy exception**: searching the consolidated text finds only a software backup copy and the accessible-formats exceptions (arts. 36 bis/ter). Art. 10 allows, «con fines didácticos o científicos», comments and notes that include «hasta mil palabras» of a literary work, only the parts indispensable for that purpose. A court applied art. 72 a) to converting works to PDF and offering them on the web ([CERLALC 2322](https://cerlalc.org/wp-content/uploads/dar/jurisprudencia/2322.pdf), via search snippet, not read in full).
- **Spain, TRLPI (RDL 1/1996)**: art. 20 — communication is not public only inside a «ámbito estrictamente doméstico» not connected to a distribution network of any kind; art. 31.2 private copy requires a lawful source («fuente lícita»), private use and no commercial aim (secondary sources via search: [UPM](https://www.upm.es/propiedad_intelectual/categoria/4/usos-permitidos-de-obras-ajenas-sin-autorizacion/), [Legaltoday](https://www.legaltoday.com/?p=63225); BOE text not read). An unauthorised Archive upload is not a lawful source.
- **EU «public» concept** (CJEU, via search summaries, unverified in the judgments): «public» means an indeterminate and fairly large number of people; small, closed, stable circles have been held not to be a new public (2024 rented flats, 2026 care-home residents). A token-gated site for a handful of friends sits in a grey zone for *communication*, but it does not cure the *reproduction* from an unlawful copy.
- **DRM**: removing DRM from a bought ebook is a separate infringement in Spain and the US (TRLPI art. 160; DMCA §1201, from memory, unverified). Argentina's position on circumvention was not researched. The agent will not do or explain DRM removal on any route.
- **Practical risk** (judgement, not law): a private, token-gated, non-indexed edition for a few people, never monetised, served from Pedro's Mac, has low enforcement probability; the exposure grows with every person invited, any public link, any search-engine leak, any copy in the public git repo, and any mention on the public site. The Archive item can disappear at any time (takedown), so a build that depends on fetching it live is fragile.
- **Project rules that bear on this**: AGENTS «No claim without a citation, no citation without an edition» (the edition is known: EUNSA 2016, ISBN above); DECISIONS 2026-10-09/2026-10-15 pattern «copyrighted works only as short excerpts plus a link» on the public site; DECISIONS on PDDPT shows Pedro accepted a *licence-ambiguity* risk before. This case is different: the text is plainly in copyright and the source is plainly unauthorised.

## 6. Routes, compared

| # | Route | Text | Notes | Legal position | Effort | Verdict |
|---|---|---|---|---|---|---|
| A | Archive OCR → private edition | yes, needs verse repair | yes, clean | unlicensed reproduction from an unauthorised copy; sharing with friends adds communication; Argentine law has no private-copy shelter | high (§7) | the only route that gives the full text and notes inside Doctrina; Pedro's call on the risk |
| B | Official API (YouVersion etc.) | unknown, probably not there | no (APIs carry text, not study notes) | clean if it existed | low | check once with a YouVersion App Key; do not count on it |
| C | Buy the ebook and extract it | — | — | needs DRM removal | — | **discarded**: DRM circumvention |
| D | Logos / Accordance export | — | — | vendor EULAs forbid bulk export; copy limits | — | **discarded** |
| E | Deep links out | — | — | clean | low | no official web reader exists to link to; a link to the Archive copy would publish the unauthorised copy; discarded |
| F | Short quotes of Navarra notes on the public site | — | excerpts | Argentina art. 10 (≤ 1,000 words, didactic, indispensable parts); Spain «cita»; matches the project's excerpt-plus-link rule | medium, editorial | compatible with the public site today; not what Pedro asked, but worth knowing |
| G | Ask EUNSA / the Faculty for a licence | yes | yes | the only fully clean way to share with anyone | an email and waiting | not chosen by Pedro; the agent recommends at least considering it, since the use is small and non-commercial and the Faculty gives the Gospels away |
| H | Each invited friend buys the 2,99 € ebook | — | — | strengthens the moral position, does not make the copy in Doctrina licensed | none | optional courtesy on top of A; not chosen |

Unusual angles checked and dropped: AI paraphrase of the text (a derivative work, and it breaks «no citation without an edition»); rebuilding Navarra from its English «Navarre Bible» (different translation, also copyrighted); scraping Logos/Accordance renderings (EULA, and still a copy).

## 7. Route A: built (block 1, data), 2026-12-19

Pedro chose route A (DECISIONS «Biblia de Navarra: route A…»). The data was extracted from the PDF's own text layer, with no OCR: 35,770 verses (73 books), 4,688 commentaries, and the «Textos del AT en el NT» appendix, written to git-ignored `data/corpus/bibles/navarra*.json`. The scripts, the full check list and its results, the numbering calls and the corrections live outside the repo in `~/doctrina-scratch/navarra/` (`QUALITY.md`), because they quote the text.

- **Never on the public site by accident:** the site and the loaders read only the editions listed in `data/sources/bibles.json` (tracked); Navarra must never be added there, nor to `translationOrder` in `packages/core/src/bible/translation-meta.ts`, nor to the AI index of the public deployment. It belongs to the private build only.
- **Reader gaps found by the data:** lettered verse keys (Esther's Greek additions, Hch 8,1a/1b), the Sirach prologue as chapter 0, headings inside a verse, and study notes are not supported by the reader today.

## 8. Facts still unverified

- Whether YouVersion carries Navarra (bible.com unreachable from this machine).
- DRM and current price on Apple Books and Kindle.
- Accordance module contents and price today (page 403).
- Navarra's versification details (Psalms, chapter splits in Esther, Daniel, Joel, Malachi).
- Full OCR error rate of the body text; how many chapters fail verse validation.
- Spanish TRLPI article texts from the BOE; CJEU judgments read in full; Argentina's stance on DRM circumvention.

## 9. Decisions open for Pedro

1. Route: A (Archive OCR, private edition) knowing §5, or G (ask for a licence) first, or F only (short note excerpts on the public site).
2. If A: permission to download `_hocr.html` (312 MB) and `_djvu.txt` (12.8 MB) from Archive into `data/raw/src/` (git-ignored), and later possibly `_jp2.zip` (4.1 GB).
3. Whether to resume the paused private-edition build (server, hostname, invite token) as the place where Navarra lives.
4. Whether to buy the official ebook as the proofing reference.
5. Whether a YouVersion App Key is created (also unblocks RVR 1960/LBLA for the private edition).
