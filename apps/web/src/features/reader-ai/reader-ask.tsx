"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { CitationProvider, useCitation } from "@/components/citation-window/citation-context";
import type { CitationWindowText } from "@/components/citation-window/types";
import type { QuoteDate } from "@/content/quote-dating";
import { markArrival } from "@/lib/arrival-mark";
import { getHighlights } from "@/lib/highlight-store";
import { getNotes } from "@/lib/note-store";
import { clearAskPill, closedAskDrawer, getAskDrawer, subscribeAskDrawer, type AskPill } from "@/lib/ask-drawer";
import { useActiveChapter } from "@/lib/active-chapter";
import { escapePriority, registerEscape } from "@/lib/escape-stack";
import { useChosenFatherEdition } from "@/lib/father-edition-choice";
import type { Locale } from "@doctrina/core/locale";
import { scrollOffset, scrollToLayoutPosition, scrollToY } from "@/lib/scroll";
import { currentTranslationChoice, subscribeTranslationChoice } from "@/lib/translation-choice";
import type { CiteHandlers } from "@/features/reader-ai/answer-parts";
import { AskDrawer } from "@/features/reader-ai/ask-drawer";
import { BackBar } from "@/features/reader-ai/back-bar";
import { Chat, type LiveChat } from "@/features/reader-ai/chat";
import {
  openConversation,
  savedConversations,
  startConversation,
  type Conversation,
} from "@/features/reader-ai/conversations";
import { HistoryPanel } from "@/features/reader-ai/history-panel";
import { focusRingClassName } from "@/features/reader-ai/motion";
import { ContextLine } from "@/features/reader-ai/context-line";
import { CitePreview, type CiteTarget } from "@/features/reader-ai/cite-preview";
import {
  AskScriptProvider,
  bibleScript,
  useAskScript,
  liveQuoteViews,
  withLiveAnswers,
  type AskScript,
} from "@/features/reader-ai/ask-script";
import { getLive, noLiveAnswers, putLiveAnswer, subscribeLive } from "@/features/reader-ai/live-answers";
import { AskOff } from "@/features/reader-ai/ask-off";
import { quoteViews } from "@/features/reader-ai/quote-views";
import type { Scope } from "@/features/reader-ai/scope-control";
import { wordMarks } from "@/features/reader-ai/script";
import type { AskText } from "@/features/reader-ai/text";
import { pickNotes } from "@/features/reader-ai/use-ask-stream";
import { clearWords, markWords } from "@/features/reader-ai/word-marks";

type ReaderAskProps = {
  locale: Locale;
  text: AskText;
  chapterTitle: string;
  books: { id: string; title: string }[];
  here: { book: string; chapter: number };
  editions: { id: string; name: string }[];
  defaultEdition: string;
  johnSix?: { book: string; chapter: number; href: string };
  bibleHrefs?: Record<string, string>;
  citationText: CitationWindowText;
  script?: AskScript;
  quoteDates?: Record<string, QuoteDate>;
  fatherEditions?: boolean;
};

const realChat = process.env.NEXT_PUBLIC_AI_CHAT === "real";
const offOwner = process.env.NEXT_PUBLIC_AI_CHAT === "off" ? (process.env.NEXT_PUBLIC_AI_OFF_OWNER ?? "") : null;
const showMs = 200;
const verseLead = 2;
const hideMs = 120;
const coarse = () => matchMedia("(pointer: coarse)").matches;
const headButtonClassName = `grid size-9 flex-none cursor-pointer place-items-center rounded-6 text-ink-2 transition-colors duration-150 ease-standard hover:bg-hover hover:text-ink aria-pressed:bg-hover aria-pressed:text-ink pointer-coarse:size-11 ${focusRingClassName}`;

export function ReaderAsk(props: ReaderAskProps) {
  const { locale, text, citationText, script: base = bibleScript, quoteDates } = props;
  const live = useSyncExternalStore(subscribeLive, getLive, () => noLiveAnswers);
  const script = useMemo(
    () =>
      realChat
        ? withLiveAnswers(base, live, {
            more: text.chat.more,
            retry: text.chat.retry,
            metaCoverage: text.chat.metaCoverage,
            metaMore: text.chat.metaMore,
          })
        : base,
    [base, live, text.chat],
  );
  const views = useMemo(
    () => ({
      ...quoteViews(locale, text.cite, base.quotes, quoteDates),
      ...(realChat ? liveQuoteViews(locale, text.cite, live) : {}),
    }),
    [locale, text.cite, base, live, quoteDates],
  );
  return (
    <AskScriptProvider value={script}>
      <CitationProvider views={views} text={citationText}>
        <AskLayer {...props} />
      </CitationProvider>
    </AskScriptProvider>
  );
}

function AskLayer({
  locale,
  text,
  chapterTitle,
  books,
  here,
  editions,
  defaultEdition,
  johnSix,
  bibleHrefs = {},
  fatherEditions = false,
}: ReaderAskProps) {
  const script = useAskScript();
  const router = useRouter();
  const citation = useCitation();
  const active = useActiveChapter() ?? here;
  const bibleStored = useSyncExternalStore(subscribeTranslationChoice, currentTranslationChoice, () => null);
  const fatherStored = useChosenFatherEdition(
    editions.map((entry) => entry.id),
    defaultEdition,
  );
  const stored = fatherEditions ? fatherStored : bibleStored;
  const edition =
    editions.find((entry) => entry.id === stored) ?? editions.find((entry) => entry.id === defaultEdition);
  const bookTitle = books.find((book) => book.id === active.book)?.title ?? "";
  const chapter = chapterTitle.replace("{book}", bookTitle).replace("{chapter}", String(active.chapter));
  const [notesOn, setNotesOn] = useState(true);
  const [contextOpen, setContextOpen] = useState(false);
  const [scope, setScope] = useState<Scope>("all");
  const pill = useSyncExternalStore(
    subscribeAskDrawer,
    () => getAskDrawer().pill,
    () => closedAskDrawer.pill,
  );
  const [preview, setPreview] = useState<{ target: CiteTarget; anchor: HTMLElement } | null>(null);
  const [back, setBack] = useState<{ from: string; y: number } | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [conversation, setConversation] = useState({ serial: 0, restored: false });
  const [saved, setSaved] = useState<Conversation[]>([]);
  const timers = useRef({ show: 0, hide: 0 });
  const windowFrom = useRef<HTMLElement | null>(null);

  const scopeNames: Record<Scope, string> = {
    chapter: text.sees.scopes.chapter.replace("{chapter}", chapter),
    bible: text.sees.scopes.bible,
    fathers: text.sees.scopes.fathers,
    all: text.sees.scopes.all,
  };

  useEffect(() => {
    if (!historyOpen) return;
    return registerEscape(escapePriority.window, () => setHistoryOpen(false));
  }, [historyOpen]);

  const dayOf = (iso: string) =>
    new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", timeZone: "UTC" })
      .format(new Date(iso))
      .replace(".", "");

  const showConversation = (restored: boolean) => {
    setHistoryOpen(false);
    clearAskPill();
    setConversation((current) => ({ serial: current.serial + 1, restored }));
  };

  const historyRows = [
    ...saved.map((entry) => ({
      key: entry.id,
      question: entry.entries[0]?.question ?? "",
      date: dayOf(entry.startedAt),
      onPick: () => {
        entry.entries.forEach((item) => {
          if (item.live) putLiveAnswer(item.live);
        });
        openConversation(entry);
        showConversation(true);
      },
    })),
    // TODO: drop the example questions once the answers are real
    ...script.exampleHistory.map((example) => ({
      key: example.date,
      question: text.chat.examples[example.date] ?? example.question,
      date: dayOf(example.date),
      onPick: () => {
        openConversation({
          id: `example-${example.date}`,
          script: script.id,
          opening: "chapter",
          startedAt: `${example.date}T12:00:00.000Z`,
          entries: [
            {
              key: 1,
              id: script.route(example.question),
              question: text.chat.examples[example.date] ?? example.question,
              pill: null,
              scopeName: scopeNames[scope],
              seconds: 4,
            },
          ],
        });
        showConversation(true);
      },
    })),
  ];

  useEffect(() => {
    if (citation.openId) return;
    windowFrom.current?.setAttribute("aria-expanded", "false");
    windowFrom.current = null;
  }, [citation.openId]);

  const hidePreview = () => {
    clearTimeout(timers.current.show);
    clearTimeout(timers.current.hide);
    setPreview(null);
  };

  useEffect(() => {
    const pending = timers.current;
    const onScroll = () => {
      clearTimeout(pending.show);
      clearTimeout(pending.hide);
      setPreview(null);
    };
    document.addEventListener("scroll", onScroll, { capture: true, passive: true });
    return () => document.removeEventListener("scroll", onScroll, { capture: true });
  }, []);

  useEffect(() => {
    if (!preview) return;
    const pending = timers.current;
    return registerEscape(escapePriority.window, () => {
      clearTimeout(pending.show);
      setPreview(null);
    });
  }, [preview]);

  const firstTap = (anchor: HTMLElement, target: CiteTarget) => {
    if (!coarse() || preview?.anchor === anchor) return false;
    clearTimeout(timers.current.show);
    setPreview({ target, anchor });
    return true;
  };

  const goToVerse = (verse: number) => {
    if (!johnSix) return;
    const unit = document.getElementById(`v-${verse}`);
    const inJohnSix = here.book === johnSix.book && here.chapter === johnSix.chapter;
    if (!inJohnSix || !unit) {
      router.push(`${johnSix.href}#v-${verse}`);
      return;
    }
    setBack((current) => current ?? { from: chapter, y: scrollY });
    history.replaceState(null, "", `#v-${verse}`);
    dispatchEvent(new HashChangeEvent("hashchange"));
    scrollToLayoutPosition(unit);
  };

  const goToPill = (chosen: AskPill) => {
    const unit = chosen.unit;
    const verse = unit ? document.getElementById(unit.anchor ?? `${unit.prefix}v-${unit.verse}`) : null;
    if (!unit || !verse) return;
    const lead =
      (unit.anchor ? null : document.getElementById(`${unit.prefix}v-${Math.max(1, unit.verse - verseLead)}`)) ?? verse;
    markArrival(verse);
    scrollToY(lead.getBoundingClientRect().top + scrollY - scrollOffset());
  };

  const goToLiveVerse = (bible: { book: string; chapter: number; verse: number }, href: string) => {
    const unit = document.getElementById(`v-${bible.verse}`);
    if (active.book !== bible.book || active.chapter !== bible.chapter || !unit) {
      const [path = href, hash] = href.split("#");
      router.push(`${path}${path.includes("?") ? "&" : "?"}place=third#${hash ?? `v-${bible.verse}`}`);
      return;
    }
    setBack((current) => current ?? { from: chapter, y: scrollY });
    history.replaceState(null, "", `#v-${bible.verse}`);
    dispatchEvent(new HashChangeEvent("hashchange"));
    scrollToLayoutPosition(unit);
  };

  const handlers: CiteHandlers = {
    onPreview: (target, anchor, immediate = false) => {
      clearTimeout(timers.current.show);
      clearTimeout(timers.current.hide);
      if (target && anchor) {
        if (immediate) setPreview({ target, anchor });
        else timers.current.show = window.setTimeout(() => setPreview({ target, anchor }), showMs);
        return;
      }
      timers.current.hide = window.setTimeout(() => setPreview(null), hideMs);
    },
    onVerse: (verse, anchor) => {
      if (firstTap(anchor, { verse })) return;
      hidePreview();
      goToVerse(verse);
    },
    onQuote: (quote, anchor) => {
      if (firstTap(anchor, { quote })) return;
      hidePreview();
      const bible = script.quote(quote).bible;
      const liveHref = getLive().wire[quote]?.href;
      if (bible && liveHref) {
        goToLiveVerse(bible, liveHref);
        return;
      }
      if (bible && johnSix) {
        if (bible.book === johnSix.book && bible.chapter === johnSix.chapter) goToVerse(bible.verse);
        else router.push(`${bibleHrefs[`${bible.book}.${bible.chapter}`]}?place=third#v-${bible.verse}`);
        return;
      }
      if (citation.openId === quote && windowFrom.current === anchor) {
        citation.close();
        return;
      }
      windowFrom.current?.setAttribute("aria-expanded", "false");
      windowFrom.current = anchor;
      anchor.setAttribute("aria-expanded", "true");
      citation.open(quote, anchor);
    },
  };

  const liveChat: LiveChat | null = realChat
    ? {
        locale,
        here: fatherEditions
          ? { kind: "father", work: active.book, edition: edition?.id ?? defaultEdition, locator: null }
          : { kind: "bible", book: active.book, chapter: active.chapter, translation: edition?.id ?? defaultEdition },
        notes: (question) =>
          pickNotes({
            notes: getNotes(),
            highlights: getHighlights(),
            active: { book: active.book, chapter: active.chapter },
            question,
            refOf: (book, number, verse) => {
              const title = books.find((entry) => entry.id === book)?.title ?? book;
              if (fatherEditions) return verse ? `${title} ${verse}` : title;
              return verse ? `${title} ${number}:${verse}` : `${title} ${number}`;
            },
            highlightText: (highlight) => {
              const spots = document.querySelectorAll<HTMLElement>(`[data-verse-text="${highlight.verse}"]`);
              const spot = spots.length === 1 ? spots[0] : null;
              return spot?.textContent ? spot.textContent.slice(highlight.from, highlight.to) : null;
            },
          }),
      }
    : null;

  return (
    <>
      <AskDrawer
        title={text.title}
        closeLabel={text.close}
        bar={
          <ContextLine
            text={text.sees}
            chapter={chapter}
            edition={edition?.name ?? ""}
            notesOn={notesOn}
            onNotes={setNotesOn}
            scope={scope}
            scopeName={text.sees.scopes[scope].replace("{chapter}", chapter)}
            onScope={setScope}
            open={contextOpen}
            onOpen={setContextOpen}
          />
        }
        overlay={<HistoryPanel open={historyOpen} label={text.chat.history} rows={historyRows} />}
        actions={
          <>
            <button
              type="button"
              data-bare-focus=""
              aria-label={text.chat.newChat}
              title={text.chat.newChat}
              onClick={() => {
                startConversation(pill?.unit ? "verse" : "chapter", script.id);
                setHistoryOpen(false);
                setConversation((current) => ({ serial: current.serial + 1, restored: false }));
              }}
              className={headButtonClassName}
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 18 18"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <path d="M9 4v10M4 9h10" />
              </svg>
            </button>
            <button
              type="button"
              data-bare-focus=""
              data-ask-history-button=""
              aria-label={text.chat.history}
              title={text.chat.history}
              aria-pressed={historyOpen}
              onClick={() => {
                if (!historyOpen) setSaved(savedConversations(script.id));
                setHistoryOpen(!historyOpen);
              }}
              className={headButtonClassName}
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 18 18"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <circle cx="9" cy="9" r="6.5" />
                <path d="M9 5.5V9l2.3 1.5" />
              </svg>
            </button>
          </>
        }
      >
        {(opening) => (
          <div key={`${opening}-${conversation.serial}`} data-ask-content="" className="flex min-h-0 flex-1 flex-col">
            {offOwner !== null ? (
              <AskOff text={text.off} owner={offOwner} />
            ) : (
              <Chat
                text={text.chat}
                chapter={chapter}
                scope={scope}
                scopeNames={scopeNames}
                notesOn={notesOn}
                pill={pill}
                handlers={handlers}
                onScopeFix={() => setScope("fathers")}
                onMarks={() => markWords(wordMarks, Number(Object.keys(wordMarks)[0]))}
                onAsk={clearWords}
                onPillGo={goToPill}
                chapterSource={`${edition?.name ?? ""}, ${chapter}`}
                restored={conversation.restored}
                live={liveChat}
              />
            )}
          </div>
        )}
      </AskDrawer>
      <CitePreview text={text.cite} shown={preview} />
      <BackBar
        label={text.cite.back}
        from={back?.from ?? null}
        onBack={() => {
          if (back) scrollToY(back.y);
          setBack(null);
        }}
      />
    </>
  );
}
