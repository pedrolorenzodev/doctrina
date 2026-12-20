import type { UiText } from "@/content/ui-text/types";
import type { ChipModel } from "@/features/shell/lookup-chips";
import { translationForLanguage } from "@doctrina/core/bible-reference/language";
import { bookName, type LookupItem, type LookupQuery } from "@doctrina/core/bible-reference/lookup";
import { translationMeta } from "@doctrina/core/bible/translation-meta";
import { editionForLanguage, spanishEdition, spanishEditionName } from "@/lib/spanish-edition";

export type LookupText = UiText["search"]["lookup"];

export function translationName(id: string): string {
  if (id === spanishEdition && spanishEditionName) return spanishEditionName;
  return translationMeta[id]?.displayName ?? id;
}

function inheritedDesc(item: LookupItem, query: LookupQuery, text: LookupText): string {
  if (!item.inherited || !item.book) return "";
  const name = bookName(item.book, query.language);
  if (item.inherited === "verse" && item.inheritedChapter !== null)
    return text.inheritedVerse.replace("{b}", name).replace("{c}", String(item.inheritedChapter));
  if (item.inherited === "chapter") return text.inheritedChapter.replace("{b}", name);
  return "";
}

export function chipModels(query: LookupQuery, queryText: LookupText): ChipModel[] {
  return query.items.map((item) => {
    const base = {
      key: `c${item.index}`,
      index: item.index,
      muted: item.muted,
      sib: item.sameBookAsPrevious,
      desc: inheritedDesc(item, query, queryText),
    };
    if (!item.passage) {
      return { ...base, state: "bad", label: item.source, committed: item.errorNow, forming: !item.errorNow };
    }
    return {
      ...base,
      state: item.completeName ? "complete" : "partial",
      label: item.label,
      committed: false,
      forming: false,
    };
  });
}

export function problemMessage(item: LookupItem, query: LookupQuery, text: LookupText): string {
  const problem = item.problem;
  if (!problem) return "";
  const source = item.source.trim();
  const name = problem.book ? bookName(problem.book, query.language) : "";
  switch (problem.code) {
    case "unknown-book":
      return text.unknownBook.replace("{s}", source);
    case "chapter-out-of-range":
      return text.chapters.replace("{b}", name).replace("{n}", String(problem.count ?? ""));
    case "verse-out-of-range":
      return text.verses
        .replace("{b}", name)
        .replace("{c}", String(problem.chapter ?? ""))
        .replace("{n}", String(problem.count ?? ""));
    case "reversed-range":
      return text.reversed;
    case "book-not-in-translation":
      return text.notInEdition;
    case "missing-context":
      return text.missingContext.split("{s}").join(source);
    default:
      return text.badLocator.replace("{s}", source);
  }
}

export function liveMessage(query: LookupQuery, text: LookupText): string {
  const found = query.passages.length;
  const translation = translationName(
    editionForLanguage(query.route?.translation ?? translationForLanguage(query.language), query.language),
  );
  let extra = "";
  const inherited = query.items.find((item) => item.passage && inheritedDesc(item, query, text));
  if (inherited) extra += `. «${inherited.source}»: ${inheritedDesc(inherited, query, text)}`;
  const failing = query.items.find((item) => item.errorNow);
  if (failing) extra += `. ${problemMessage(failing, query, text)}`;
  const bad = query.items.length - found;
  const head = (found === 1 ? text.liveOne : text.liveMany.replace("{n}", String(found))).replace("{t}", translation);
  return `${head}${bad > 0 && !extra ? `. ${text.liveBad.replace("{n}", String(bad))}` : ""}${extra}`;
}
