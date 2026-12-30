import { irregularForms } from "@doctrina/core/bible-search/irregular-forms";
import type { SearchableEdition } from "@doctrina/core/bible-search/types";

const hasVowel = /[aeiouy]/;
const doubledEnding = /([bdfgmnprt])\1$/;

function englishRoot(root: string): string {
  if (doubledEnding.test(root)) return root.slice(0, -1);
  if (root.endsWith("i")) return `${root.slice(0, -1)}y`;
  if (root.endsWith("e")) return root.slice(0, -1);
  return root;
}

function englishStem(word: string): string {
  let base = word.length > 5 && /[^aeiou]our/.test(word) ? word.replace(/our(?=s?$|ed$|ing$)/, "or") : word;
  if (base.length < 4) return base;
  if (/(?:ss|sh|ch|x|z)es$/.test(base)) base = base.slice(0, -2);
  else if (base.endsWith("ies") && base.length > 4) base = `${base.slice(0, -3)}y`;
  else if (/[^su]s$/.test(base)) base = base.slice(0, -1);
  const verbal = /^(.{3,})(?:ed|eth|est|ing)$/.exec(base);
  if (verbal && hasVowel.test(verbal[1]!)) return englishRoot(verbal[1]!);
  return base.length > 3 ? englishRoot(base) : base;
}

const verbEndings = [
  "ariamos eriamos iriamos asteis isteis aremos eremos iremos abamos",
  "ieron aron areis ereis ireis arian erian irian iendo ieres abais",
  "aos aban ando aran eran iran aras eras iras aste iste ados adas idos idas amos emos imos",
  "aba ado ada ido ida ais eis aria eria iria are ere ire ara era ira ian ad ed id ar er ir",
  "io ia an en",
]
  .join(" ")
  .split(" ")
  .sort((a, b) => b.length - a.length);
const longVerbEndings = verbEndings.filter((ending) => ending.length > 2);
const shortVerbEndings = verbEndings.filter((ending) => ending.length <= 2);

const shortRootMark = "-";
const finalVowels = ["a", "e", "i", "o", "u"];

const attachedPronouns = /^(.{2,}(?:ar|er|ir|ad|ed|id|ando|iendo)|.{3,}[ae]n)(?:me|te|se|nos|os|lo|la|le|los|las|les)$/;

const softEnding = /^[ei]/;

function spanishRoot(root: string, ending: string): string {
  const hardC = root.endsWith("qu") || (root.endsWith("c") && !root.endsWith("zc") && !softEnding.test(ending));
  const spelled = hardC ? root.replace(/(?:qu|c)$/, "k") : root.replace(/zc$|c$/, "z").replace(/gu$/, "g");
  return spelled
    .replace(/ie(?=[^aeiou])/, "e")
    .replace(/ue(?=[^aeiou])/, (match, at: number) => (/[qg]/.test(root.charAt(at - 1)) ? match : "o"));
}

function singular(word: string): string {
  if (word.length > 4 && word.endsWith("ces")) return `${word.slice(0, -3)}z`;
  if (word.length > 4 && /[nlrdjy]es$/.test(word)) return word.slice(0, -2);
  return word.length > 3 && /[aeo]s$/.test(word) ? word.slice(0, -1) : word;
}

function rootWithout(word: string, endings: string[]): string | null {
  const ending = endings.find((candidate) => word.endsWith(candidate) && word.length - candidate.length >= 3);
  if (ending === undefined) return null;
  const root = spanishRoot(word.slice(0, -ending.length), ending);
  return root.length > 3 ? root : `${root}${shortRootMark}`;
}

function withoutPronoun(word: string): string {
  const base = attachedPronouns.exec(word)?.[1];
  return base === undefined || /[ae]n[oa]s$/.test(word) ? word : base;
}

function spanishStem(word: string): string {
  const base = withoutPronoun(word);
  if (base !== word) return wordStem(base, "es");
  if (base.length < 5) return singular(base);
  const verbRoot = rootWithout(base, longVerbEndings);
  if (verbRoot !== null) return verbRoot;
  const one = singular(base);
  if (one.length < 5) return one;
  return rootWithout(one, shortVerbEndings) ?? rootWithout(one, finalVowels) ?? spanishRoot(one, "");
}

export function wordStem(word: string, language: SearchableEdition["language"]): string {
  const irregular = irregularForms[language].get(word);
  if (irregular !== undefined) return irregular;
  return language === "es" ? spanishStem(word) : englishStem(word);
}
