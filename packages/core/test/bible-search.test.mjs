import { existsSync, readFileSync } from "node:fs";
import { bibleVersification, normalizeBibleFile } from "@doctrina/core/bible/normalize-bible";
import { alignEditions } from "@doctrina/core/bible-search/align-editions";
import { parseQuery } from "@doctrina/core/bible-search/parse-query";
import { queryLanguage } from "@doctrina/core/bible-search/query-language";
import { searchVerses } from "@doctrina/core/bible-search/search-verses";
import { typoDistance } from "@doctrina/core/bible-search/typo-distance";
import { buildVerseIndex } from "@doctrina/core/bible-search/verse-index";
import { wordStem } from "@doctrina/core/bible-search/word-stem";

const failures = [];
let cases = 0;
const check = (label, actual, expected) => {
  cases += 1;
  const [got, wanted] = [JSON.stringify(actual), JSON.stringify(expected)];
  if (got !== wanted) failures.push(`${label}: expected ${wanted}, got ${got}`);
};

const verse = (place, text) => {
  const [book, chapter, number] = place.split(".");
  return { book, chapter: Number(chapter), verse: Number(number), text };
};
const edition = (id, language, versification, texts) =>
  buildVerseIndex({
    id,
    language,
    versification,
    verses: Object.entries(texts).map(([place, text]) => verse(place, text)),
  });

const bsb = edition("bsb", "en", "kjv", {
  "Ps.22.1": "My God, my God, why have You forsaken me? Why are You so far from saving me?",
  "Ps.23.1": "The LORD is my shepherd; I shall not want.",
  "Ps.23.2": "He makes me lie down in green pastures; He leads me beside quiet waters.",
  "Matt.16.18": "And I tell you that you are Peter, and on this rock I will build My church.",
  "Matt.16.19": "I will give you the keys of the kingdom of heaven.",
  "Mark.1.15": "The kingdom of God is near; heaven is open. Repent and believe in the gospel!",
  "John.3.16": "For God so loved the world that He gave His one and only Son.",
  "John.11.35": "Jesus wept.",
  "Jas.3.2": "We all stumble in many ways. If anyone is never at fault in what he says, he is a perfect man.",
  "Jas.3.5": "In the same way, the tongue is a small part of the body, but it boasts of great things.",
  "1Pet.3.10": "Whoever would love life and see good days must keep his tongue from evil.",
});
const dra = edition("dra", "en", "vulgate", {
  "Ps.21.1": "Unto the end, for the morning protection, a psalm for David.",
  "Ps.21.2": "O God my God, look upon me: why hast thou forsaken me? Far from my salvation are the words of my sins.",
  "Ps.22.1": "A psalm for David. The Lord is my shepherd: I shall want nothing.",
  "Ps.22.2": "He hath set me in a place of green pasture. He hath brought me up, on the water of refreshment.",
  "Jas.3.2": "For in many things we all offend. If any man offend not in word, the same is a perfect man.",
});
const spanish = edition("rv1909", "es", "hebrew-chapters-kjv-verses", {
  "Ps.23.1": "JEHOVÁ es mi pastor; nada me faltará.",
  "Prov.4.19": "El camino de los impíos es como la oscuridad: no saben en qué tropiezan.",
  "Matt.16.18": "Mas yo también te digo, que tú eres Pedro, y sobre esta piedra edificaré mi iglesia.",
  "John.11.35": "Y lloró Jesús.",
  "Phil.4.13": "Todo lo puedo en Cristo que me fortalece.",
  "Jas.3.5": "Así también, la lengua es un miembro pequeño, y se gloría de grandes cosas.",
  "1Pet.3.10": "El que quiere amar la vida, refrene su lengua de mal.",
});
const indexes = [spanish, bsb, dra];

const name = (hit) => `${hit.book}.${hit.chapter}.${hit.verse}`;
const search = (query, options = {}) =>
  searchVerses(options.indexes ?? indexes, query, { preferred: [], offset: 0, limit: 10, ...options });
const places = (query, options) => search(query, options).hits.map(name);
const marked = (hit) => hit.marks.map(([from, to]) => hit.text.slice(from, to));

const stumble = search("we all stumble in many ways").hits[0];
check("a remembered sentence", [name(stumble), stumble.edition, stumble.quality], ["Jas.3.2", "bsb", "phrase"]);
check("a phrase is one mark", marked(stumble), ["We all stumble in many ways"]);
check("another word form", places("stumbled"), ["Jas.3.2"]);
check("a Spanish verb form", places("tropezar"), ["Prov.4.19"]);
const offend = search("we offend in many things").hits[0];
check("the words of another edition", [name(offend), offend.edition], ["Jas.3.2", "dra"]);
check("typos, chat shortcuts and no accents", places("todo lo puedo en cristo q me fortalese"), ["Phil.4.13"]);
check("missing and changed words", places("god so loved world gave his son")[0], "John.3.16");
check("swapped words", places("wept jesus")[0], "John.11.35");
const typing = search("the lord is my shep").hits[0];
check("the last word unfinished", [name(typing), marked(typing)[0]], ["Ps.23.1", "The LORD is my shep"]);
check("quoted words stay in a row", places('"kingdom of heaven"'), ["Matt.16.19"]);
check("angle quotes", places("«sobre esta piedra»"), ["Matt.16.18"]);
check("an unclosed quote", places('"kingdom of hea'), ["Matt.16.19"]);
check("quoted words in the wrong order", places('"heaven of kingdom"'), []);
check("a book name puts its verses first", places("santiago lengua")[0], "Jas.3.5");
check("a book name in English", places("james tongue")[0], "Jas.3.5");
check("a book name that is also in the text", parseQuery("juan").bookHint, null);

const twoVerses = "He makes me lie down in green pastures; He leads me beside quiet waters. Jesus wept. (John 11:35)";
check("two pasted verses", places(twoVerses).sort(), ["John.11.35", "Ps.23.2"]);

const shepherd = search("the lord is my shepherd I shall want", { preferred: ["dra"] });
check("Psalm 22 of the Vulgate is Psalm 23", [shepherd.total, shepherd.hits[0].alsoIn.length], [1, 1]);
const alignment = alignEditions(indexes);
const placeOf = (at, place) => alignment.placeOf[at][indexes[at].verses.findIndex((one) => name(one) === place)];
check("the same psalm shares a place", placeOf(2, "Ps.22.1") === placeOf(1, "Ps.23.1"), true);
check("different psalms with one number do not", placeOf(2, "Ps.22.1") === placeOf(1, "Ps.22.1"), false);
check("a psalm title moves the verse number", placeOf(2, "Ps.21.2") === placeOf(1, "Ps.22.1"), true);

const tie = (preferred) => {
  const twins = ["one", "two"].map((id) => edition(id, "en", "kjv", { "John.11.35": "Jesus wept." }));
  const [hit] = search("jesus wept", { indexes: twins, preferred }).hits;
  return [hit.edition, hit.alsoIn];
};
check("equal texts follow the preferred order", tie(["two"]), ["two", ["one"]]);
check("without a preference, the order of the indexes", tie([]), ["one", ["two"]]);

for (const query of ["", "  ", "?!", "😀", '"', '""', "\u0301", "12", "a", "[(*+", "__proto__", "constructor"]) {
  check(`no failure for ${JSON.stringify(query)}`, search(query).total >= 0, true);
}
check("nothing for an unknown word", search("xqzwk").total, 0);
check("a lone mistyped word", places("estumble"), ["Jas.3.2"]);
check("a guess beside an unknown word is not enough", places("estumble qwxzk"), []);
check("a known word beside an unknown one is", places("stumble qwxzk"), ["Jas.3.2"]);
check("a very long query", search("the lord is my shepherd ".repeat(220)).total >= 0, true);
check("no indexes", search("love", { indexes: [] }), { total: 0, hits: [] });
const everything = places("the");
check("pages follow each other", [...places("the", { limit: 2 }), ...places("the", { offset: 2 })], everything);
check("an offset past the end", places("the", { offset: 500 }), []);

check("common typos cost less", typoDistance("fortalese", "fortalece", 2), 0.5);
check("swapped letters are one mistake", typoDistance("diavlo", "diablo", 1) + typoDistance("teh", "the", 1), 1.5);
const sameStem = (language, words) => new Set(words.map((word) => wordStem(word, language))).size;
check("Spanish forms", sameStem("es", ["tropezar", "tropiezan", "tropezo", "tropezando", "tropiezo"]), 1);
const plurals = [
  ["pidan", "pedid", "pidais", "pedi"],
  ["alegrense", "alegraos", "alegren"],
  ["vayan", "id", "vayais"],
  ["hagan", "haced", "hagais"],
  ["vengan", "venid", "veni"],
  ["tienen", "teneis"],
  ["seran", "sereis"],
  ["perdonen", "perdonad", "perdoneis"],
  ["arrepientanse", "arrepentios"],
  ["ustedes", "vosotros"],
];
for (const words of plurals) check(`one form: ${words.join(", ")}`, sameStem("es", words), 1);
check("nouns that look like verbs", sameStem("es", ["mar", "marido", "maria", "miedo", "medio", "espada"]), 6);
check("the language of a query", queryLanguage(indexes, "todo lo puedo"), "es");
check("the language of an English query", queryLanguage(indexes, "we all stumble"), "en");
check("a name has no language", queryLanguage(indexes, "jesus"), null);
check("nothing typed has no language", queryLanguage(indexes, ""), null);
const editionsFor = (preferred) => search("jesus", { preferred }).hits.map(({ edition }) => edition);
check("a name follows the preferred language", [editionsFor(["rv1909"]), editionsFor(["bsb"])], [["rv1909"], ["bsb"]]);
check("Spanish spelling changes", sameStem("es", ["buscar", "busquen", "buscad"]), 1);
check("Spanish plurals", sameStem("es", ["cielo", "cielos"]), 1);
check("Spanish words kept apart", sameStem("es", ["vida", "vid", "vino", "casa", "caso"]), 5);
check("English forms", sameStem("en", ["stumble", "stumbled", "stumbles", "stumbling", "stumbleth"]), 1);
check("irregular English forms", sameStem("en", ["give", "gave", "given", "giveth"]), 1);

const corpus = new URL("../../../data/corpus/bibles/", import.meta.url);
const languages = { rv1909: "es", bsb: "en", kjv: "en", "web-c": "en", dra: "en" };
const files = Object.entries(languages).map(([id, language]) => ({ id, language, url: new URL(`${id}.json`, corpus) }));
const hasCorpus = files.every(({ url }) => existsSync(url));
if (hasCorpus) {
  const full = files.map(({ id, language, url }) =>
    buildVerseIndex({
      id,
      language,
      versification: bibleVersification[id],
      verses: normalizeBibleFile(id, JSON.parse(readFileSync(url, "utf8"))).rows,
    }),
  );
  const inBible = (query, options) => search(query, { indexes: full, ...options });
  const first = (query) => name(inBible(query).hits[0]);
  check("corpus: the owner's sentence", first("we all stumble in many ways"), "Jas.3.2");
  check("corpus: half of it", first("we all stumble"), "Jas.3.2");
  const firstPage = inBible("stumble", { limit: 5 }).hits.map(name);
  check("corpus: one word reaches it on the first page", firstPage.includes("Jas.3.2"), true);
  check("corpus: a phrase has a short list", inBible("we all stumble in many ways").total < 10, true);
  check("corpus: typing", first("the lord is my shep"), "Ps.23.1");
  check("corpus: typos", first("todo lo puedo en cristo q me fortalese"), "Phil.4.13");
  const wholeOnly = inBible("fe", { limit: 3000 }).hits;
  check(
    "corpus: a whole word is not a beginning",
    wholeOnly.every(({ edition }) => edition === "rv1909"),
    true,
  );
  check("corpus: a plural command", first("pidan y se les dara"), "Matt.7.7");
  check("corpus: a repeated word", first("polvo eres y en polvo te convertiras"), "Gen.3.19");
  check("corpus: names have no language", queryLanguage(full, "abraham isaac jacob"), null);
  const unrelated = ["asdf qwer", "messi argentina", "netflix password"];
  check(
    "corpus: nothing for unrelated words",
    unrelated.map((query) => inBible(query).total),
    [0, 0, 0],
  );
  check("corpus: a mistyped word alone", inBible("estumble").hits.map(name).includes("Jas.3.2"), true);
  const psalm = inBible("the lord is my shepherd").hits.filter(({ book }) => book === "Ps");
  check("corpus: Psalm 23 appears once", psalm.filter(({ chapter }) => chapter === 22 || chapter === 23).length, 1);
  const rows = inBible("amor", { limit: 1000 });
  check("corpus: no verse twice", new Set(rows.hits.map(name)).size, rows.hits.length);
  check("corpus: every row can be reached", rows.hits.length, rows.total);
}

if (failures.length > 0) {
  console.error(failures.map((failure) => `FAIL ${failure}`).join("\n"));
  process.exit(1);
}
console.log(`Verse search: ${cases} cases passed${hasCorpus ? "" : " (no corpus, its checks skipped)"}.`);
