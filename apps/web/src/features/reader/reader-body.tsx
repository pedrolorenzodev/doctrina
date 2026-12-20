"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { AskButton } from "@/components/ask-button";
import { closedAskDrawer, fieldOnOpen, getAskDrawer, openAskDrawer, subscribeAskDrawer } from "@/lib/ask-drawer";
import { UndoBar } from "@/components/undo-bar";
import { ColumnHead, type ColumnHeadText } from "@/features/reader/column-head";
import { ChapterText, type PassageFocus, type SecondReading } from "@/features/reader/chapter-text";
import { ReadMarker } from "@/features/reader/read-marker";
import { RedNotice } from "@/features/reader/red-notice";
import { computedRedEditions } from "@doctrina/core/bible/red-letters";
import { getReadChapters, subscribeReadChapters } from "@/lib/read-chapter-store";
import { readChapterKey } from "@doctrina/core/read-chapters";
import { goToUnit } from "@/features/reader/go-to-unit";
import { keepAboveSheet } from "@/features/reader/keep-above-sheet";
import { DeleteDialog, deleteExcerpt, type DeleteDialogText } from "@/components/delete-dialog";
import { NoteCards, verseTop, type NoteCard } from "@/features/reader/note-cards";
import { YourNotesButton } from "@/features/reader/your-notes-button";
import { YourNotesPanel, type YourNotesText } from "@/features/reader/your-notes-panel";
import {
  isYourNotesOpen,
  setYourNotesOpen,
  subscribeYourNotes,
  useYourNotesOpen,
} from "@/features/reader/your-notes-store";
import { NoteEditor } from "@/features/reader/note-editor";
import { clearNoteWords, markNoteWords } from "@/features/reader/note-words";
import { PanelNotes } from "@/features/reader/panel-notes";
import { FolderPicker, type FolderPickerText } from "@/features/reader/folder-picker";
import type { PanelSection } from "@/features/reader/panel-sections";
import { PanelTranslations } from "@/features/reader/panel-translations";
import { PanelNumbering } from "@/features/reader/panel-numbering";
import { PanelWords } from "@/features/reader/panel-words";
import type { ReaderSelection, VerseRange } from "@/features/reader/read-selection";
import { SelectionToolbar } from "@/features/reader/selection-toolbar";
import { useChapterHighlights } from "@/features/reader/use-chapter-highlights";
import { useChapterNotes } from "@/features/reader/use-chapter-notes";
import { useChosenTranslation } from "@/lib/use-chosen-translation";
import { useSecondMode, useSecondTranslation, useSideRoom } from "@/features/reader/use-second-translation";
import type { Locale } from "@doctrina/core/locale";
import { chooseSecondTranslation } from "@/lib/second-translation";
import { chooseTranslation } from "@/lib/translation-choice";
import { useUndo } from "@/lib/use-undo";
import { readerPanelFrom, VersePanel } from "@/features/reader/verse-panel";
import { nbspBeforeDigits } from "@/lib/locator";
import { clippedQuote, openNoteEvent, type Note, type NoteDraft, type OpenNoteDetail } from "@doctrina/core/notes";
import { numberingDiffers } from "@doctrina/core/bible/numbering-note";
import type { ReaderTranslationView } from "@/content/get-reader-chapter";
import type { VerseUse } from "@/content/get-verse-uses";
import { PanelUses } from "@/features/reader/panel-uses";
import type { ChapterCommentary } from "@/content/bible/commentary";
import type { CommentaryText } from "@/features/reader/commentary-panel";
import { setOpenCommentary } from "@/features/reader/commentary-store";
import { useCommentary } from "@/features/reader/use-commentary";

type ReaderBodyProps = {
  passage?: PassageFocus | null;
  views: ReaderTranslationView[];
  wordCounts: Record<string, number>;
  uses: Record<string, VerseUse[]>;
  defaultId: string;
  bookId: string;
  deuteroNotice: string | null;
  numberingNote: string;
  idPrefix: string;
  href: string;
  active: boolean;
  commentary?: ChapterCommentary | null;
  panel: {
    locale: Locale;
    text: Parameters<typeof VersePanel>[0]["text"];
    highlight: Parameters<typeof VersePanel>[0]["highlight"]["text"] & { done: string; removed: string; undo: string };
    notes: {
      add: string;
      label: string;
      placeholder: string;
      about: string;
      saved: string;
      deleteNote: string;
      one: string;
      many: string;
      inEdition: string;
      cardsLabel: string;
      cardForeign: string;
      delete: DeleteDialogText;
      removed: string;
    } & FolderPickerText;
    bookName: string;
    chapter: number;
    verseReference: string;
    shortCitation: string;
    verseRange: string;
    toolbar: Omit<Parameters<typeof SelectionToolbar>[0]["text"], "highlight">;
    yourNotes: YourNotesText;
    commentary: CommentaryText;
    read: { mark: string; short: string; marked: string };
    redNotice: { message: string; email: string; close: string };
    columnHeads: ColumnHeadText;
    ask?: { label: string; keyHint: string };
  };
};

const noteClassName = "mt-5.5 mb-0 max-w-140 text-reader-note text-ink-3";

export function ReaderBody({
  passage = null,
  views,
  wordCounts,
  uses,
  defaultId,
  bookId,
  deuteroNotice,
  numberingNote,
  idPrefix,
  href,
  active,
  commentary = null,
  panel,
}: ReaderBodyProps) {
  const chosen = useChosenTranslation(
    views.map((view) => view.id),
    defaultId,
  );
  const selected = views.find((view) => view.id === chosen) ?? views[0]!;
  const defaultView = views.find((view) => view.id === defaultId) ?? selected;
  const secondChoice = useSecondTranslation(
    views.map((view) => view.id),
    selected.id,
  );
  const sideRoom = useSideRoom();
  const sideLayout = useSecondMode() === "side" && sideRoom;
  const pickerOptions = views.map(({ id, abbreviation, displayName, language }) => ({
    id,
    abbreviation,
    displayName,
    language,
  }));
  const changeFirst = (id: string) => {
    if (secondChoice.id === id) chooseSecondTranslation({ mode: secondChoice.mode, id: selected.id });
    chooseTranslation(id);
  };
  const changeSecond = (id: string) => {
    if (id === selected.id && secondChoice.id) chooseTranslation(secondChoice.id);
    chooseSecondTranslation({ mode: secondChoice.mode, id });
  };
  const secondView = views.find((view) => view.id === secondChoice.id) ?? null;
  const second: SecondReading | null =
    secondView && secondChoice.mode !== "off"
      ? {
          id: secondView.id,
          mode: secondChoice.mode === "side" && sideRoom ? "side" : "below",
          abbreviation: secondView.abbreviation,
          name: secondView.name,
          lang: secondView.language,
          verses: new Map(secondView.verses.map((entry) => [entry.verse, { text: entry.text, red: entry.red }])),
        }
      : null;
  const [picked, setPicked] = useState<number | null>(null);
  const [pickedSecond, setPickedSecond] = useState(false);
  const [byKeyboard, setByKeyboard] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);
  const opener = useRef<HTMLElement | null>(null);
  const textRoot = useRef<HTMLDivElement>(null);
  const yourOpen = useYourNotesOpen();
  const askOpen = useSyncExternalStore(
    subscribeAskDrawer,
    () => getAskDrawer().open,
    () => closedAskDrawer.open,
  );
  const verse = picked !== null && selected.verses.some((entry) => entry.verse === picked) ? picked : null;
  const undoState = useUndo();
  const redIsOurs = computedRedEditions.includes(selected.id) && selected.verses.some((entry) => entry.red);
  const chapterRead = useSyncExternalStore(
    subscribeReadChapters,
    () => getReadChapters().has(readChapterKey(bookId, panel.chapter)),
    () => false,
  );
  const highlights = useChapterHighlights({
    translationId: selected.id,
    column: "first",
    root: textRoot,
    book: bookId,
    chapter: panel.chapter,
    done: panel.highlight.done,
    removed: panel.highlight.removed,
    showUndo: undoState.show,
  });
  const highlightsSecond = useChapterHighlights({
    translationId: secondView?.id ?? "",
    column: "second",
    root: textRoot,
    book: bookId,
    chapter: panel.chapter,
    done: panel.highlight.done,
    removed: panel.highlight.removed,
    showUndo: undoState.show,
  });
  const inSecond = pickedSecond && second !== null && secondView !== null;
  const contextView = inSecond ? secondView : selected;
  const contextHighlights = inSecond ? highlightsSecond : highlights;
  const highlightsOf = (ranges: VerseRange[]) =>
    secondView !== null && ranges[0]?.translationId === secondView.id ? highlightsSecond : highlights;
  const notes = useChapterNotes({
    translationId: selected.id,
    book: bookId,
    chapter: panel.chapter,
    removedMessage: panel.notes.removed,
    showUndo: undoState.show,
  });

  const commentaryShown = commentary !== null && passage === null && selected.id === commentary.edition;
  const reading = useCommentary({
    commentary: commentaryShown ? commentary : null,
    chapterKey: href,
    verseIds: selected.verses.map((entry) => entry.verse),
    idPrefix,
    textRoot,
    text: panel.commentary,
    closeLabel: panel.text.close,
    layoutKey: `${sideLayout}`,
    onOpen: () => {
      setPicked(null);
      setPickedSecond(false);
      notes.close();
      setYourNotesOpen(false);
    },
  });
  const commentaryOpen = reading.openId !== null;
  useEffect(() => {
    if (!commentaryShown && commentaryOpen) setOpenCommentary(null);
  }, [commentaryShown, commentaryOpen]);
  const printedOf = (id: number) => selected.verses.find((entry) => entry.verse === id)?.label ?? String(id);
  const referenceOf = (first: number, last: number) =>
    (first === last ? panel.verseReference : panel.verseRange)
      .replace("{book}", panel.bookName)
      .replace("{chapter}", String(panel.chapter))
      .replace("{verse}", printedOf(first))
      .replace("{from}", printedOf(first))
      .replace("{to}", printedOf(last));
  const plainReference = verse === null ? "" : referenceOf(verse, verse);
  const reference = nbspBeforeDigits(plainReference);
  const citation = panel.shortCitation
    .replace("{reference}", plainReference)
    .replace("{edition}", contextView.abbreviation);
  const selectionCitation = (selection: ReaderSelection) => {
    const first = selection.ranges[0]?.verse ?? 0;
    const last = selection.ranges[selection.ranges.length - 1]?.verse ?? first;
    const edition = views.find((view) => view.id === selection.ranges[0]?.translationId) ?? selected;
    const short = panel.shortCitation
      .replace("{reference}", referenceOf(first, last))
      .replace("{edition}", edition.abbreviation);
    return `«${selection.text}» ${short}.`;
  };
  const dateLabel = (time: number) =>
    new Intl.DateTimeFormat(panel.locale, { day: "numeric", month: "short", year: "numeric" }).format(time);

  const close = useCallback(() => {
    setPicked(null);
    setPickedSecond(false);
    notes.close();
    opener.current?.focus({ preventScroll: true });
  }, [notes]);
  const open = (next: number, keyboard: boolean, element: HTMLElement | null, side = false) => {
    setYourNotesOpen(false);
    setOpenCommentary(null);
    setPickedSecond(side);
    opener.current = element;
    setByKeyboard(keyboard);
    setPicked(next);
    if (element) keepAboveSheet(element, readerPanelFrom);
  };
  const chooseVerse = (next: number, keyboard: boolean, element: HTMLElement, side: boolean) => {
    if (getSelection()?.toString()) return;
    if (picked === next && pickedSecond === side) {
      close();
      return;
    }
    if (notes.editing && notes.editing.draft.verse !== next) notes.close();
    open(next, keyboard, element, side);
  };
  const select = (next: number, keyboard: boolean, element: HTMLElement) => chooseVerse(next, keyboard, element, false);
  const selectSecond = (next: number, keyboard: boolean, element: HTMLElement) =>
    chooseVerse(next, keyboard, element, true);
  const noteMarkOf = (number: number) => {
    const list = notes.at(number);
    if (list.length === 0) return null;
    const base = list.length === 1 ? panel.notes.one : panel.notes.many.replace("{n}", String(list.length));
    const foreign = list.every((note) => note.scope === "words" && note.translationId !== selected.id) ? list[0] : null;
    const view = foreign ? views.find((candidate) => candidate.id === foreign.translationId) : null;
    return view ? panel.notes.inEdition.replace("{mark}", base).replace("{edition}", view.abbreviation) : base;
  };
  const draftReference = (draft: NoteDraft) => {
    const place = nbspBeforeDigits(referenceOf(draft.verse, draft.verseTo));
    return panel.notes.about.replace(
      "{reference}",
      draft.scope === "words" && draft.quote ? `${place}: «${clippedQuote(draft.quote)}»` : place,
    );
  };
  const noteOnWords = (selection: ReaderSelection) => {
    const first = selection.ranges[0];
    const last = selection.ranges[selection.ranges.length - 1];
    if (!first || !last) return;
    open(first.verse, false, null, first.translationId !== undefined && first.translationId === secondView?.id);
    notes.openNew({
      scope: "words",
      verse: first.verse,
      verseTo: last.verse,
      from: first.from,
      to: last.to,
      quote: selection.text,
      ...(first.translationId ? { translationId: first.translationId } : {}),
    });
  };
  const differs = numberingDiffers(
    { id: selected.id, versification: selected.versification, verseCount: selected.verses.length },
    { id: defaultView.id, versification: defaultView.versification, verseCount: defaultView.verses.length },
    bookId,
  );
  const editor = notes.editing && notes.editing.draft.verse === verse ? notes.editing : null;
  const verseNotes = verse === null ? [] : notes.at(verse).filter((note) => note.id !== editor?.noteId);
  const sectionText = panel.text.sections;
  const usesOfVerse = verse === null || differs ? [] : (uses[String(verse)] ?? []);
  const numberingBody = (
    <PanelNumbering
      message={sectionText.numbering
        .replace("{edition}", selected.abbreviation)
        .replace("{reference}", defaultView.abbreviation)}
      action={sectionText.showInDefault.replace("{reference}", defaultView.abbreviation)}
      onShowDefault={() => changeFirst(defaultView.id)}
    />
  );
  const wordsOfChapter = Object.keys(wordCounts).length > 0;
  const usesOfChapter = Object.keys(uses).length > 0;
  const wordsOfVerse = verse === null ? 0 : (wordCounts[String(verse)] ?? 0);
  const otherEditions =
    verse === null
      ? []
      : views
          .filter((view) => view.id !== contextView.id)
          .filter(
            (view) =>
              !numberingDiffers(
                { id: contextView.id, versification: contextView.versification, verseCount: contextView.verses.length },
                { id: view.id, versification: view.versification, verseCount: view.verses.length },
                bookId,
              ),
          )
          .flatMap((view) => {
            const entry = view.verses.find((candidate) => candidate.verse === verse);
            if (!entry) return [];
            const language = view.language === "es" ? sectionText.spanish : sectionText.english;
            return [{ id: view.id, name: view.displayName, language, lang: view.language, text: entry.text }];
          });
  const sections: PanelSection[] = [
    ...(editor || verseNotes.length > 0
      ? [
          {
            id: "notes",
            label: sectionText.notes,
            ...(verseNotes.length > 0 ? { count: verseNotes.length } : {}),
            content: (
              <>
                {editor ? (
                  <NoteEditor
                    key={editor.session}
                    reference={draftReference(editor.draft)}
                    initial={notes.current?.text ?? ""}
                    savedAt={notes.current?.updatedAt ?? null}
                    dateLabel={dateLabel}
                    text={panel.notes}
                    onSave={notes.save}
                    onClose={notes.close}
                    onDelete={() => (editor.noteId ? setDeleting(editor.noteId) : notes.close())}
                    folders={
                      <FolderPicker text={panel.notes} value={notes.folderIdsOf} onChange={notes.setFolderIds} />
                    }
                  />
                ) : null}
                <PanelNotes notes={verseNotes} dateLabel={dateLabel} onOpen={notes.openExisting} />
              </>
            ),
          },
        ]
      : []),
    wordsOfVerse > 0 && !differs
      ? {
          id: "words",
          label: sectionText.words,
          count: wordsOfVerse,
          content: (
            <PanelWords
              locale={panel.locale}
              book={bookId}
              bookName={panel.bookName}
              chapter={panel.chapter}
              verse={verse ?? 0}
              text={panel.text.words}
            />
          ),
        }
      : { id: "words", label: sectionText.words, content: differs && wordsOfChapter ? numberingBody : null },
    usesOfVerse.length > 0
      ? {
          id: "uses",
          label: sectionText.uses,
          count: usesOfVerse.length,
          content: <PanelUses uses={usesOfVerse} text={panel.text.uses} />,
        }
      : { id: "uses", label: sectionText.uses, content: differs && usesOfChapter ? numberingBody : null },
    ...(otherEditions.length > 0
      ? [
          {
            id: "translations",
            label: sectionText.translations,
            count: otherEditions.length,
            content: <PanelTranslations items={otherEditions} />,
          },
        ]
      : []),
  ];
  const chapterNotes = selected.verses.flatMap((entry) => notes.at(entry.verse));
  const cards: NoteCard[] = chapterNotes.map((note) => {
    const first = note.verse ?? 0;
    const place = nbspBeforeDigits(referenceOf(first, note.verseTo ?? first));
    const foreign = note.scope === "words" && note.translationId !== selected.id;
    const edition = views.find((candidate) => candidate.id === note.translationId)?.abbreviation;
    return {
      id: note.id,
      verse: first,
      place:
        foreign && edition
          ? panel.notes.cardForeign.replace("{reference}", place).replace("{edition}", edition)
          : place,
      text: note.text,
      date: dateLabel(note.updatedAt),
    };
  });
  const live = active || verse !== null || commentaryOpen || deleting !== null || (undoState.undo?.open ?? false);
  const deletingCard = deleting === null ? null : (cards.find((card) => card.id === deleting) ?? null);
  const secondId = secondView?.id ?? null;
  const latest = useRef({ chapterNotes, translationId: selected.id, secondId, notesAt: notes.at });
  useEffect(() => {
    latest.current = { chapterNotes, translationId: selected.id, secondId, notesAt: notes.at };
  });
  useEffect(() => {
    const onOpenNote = (event: Event) => {
      const { text } = (event as CustomEvent<OpenNoteDetail>).detail;
      const note = notes.ofChapter.find((candidate) => candidate.text === text);
      if (!note || note.verse === null) return;
      event.preventDefault();
      open(note.verse, false, null);
      notes.openExisting(note);
    };
    window.addEventListener(openNoteEvent, onOpenNote);
    return () => window.removeEventListener(openNoteEvent, onOpenNote);
  });
  const [previewed, setPreviewed] = useState<number | null>(null);
  const previewNotes = useCallback((found: Note[], verseNumber: number | null) => {
    if (found.length > 0 && textRoot.current)
      markNoteWords(textRoot.current, found, latest.current.translationId, latest.current.secondId);
    else clearNoteWords();
    setPreviewed(verseNumber);
  }, []);
  const previewNote = useCallback(
    (id: string | null) => {
      const note = id === null ? undefined : latest.current.chapterNotes.find((candidate) => candidate.id === id);
      previewNotes(note ? [note] : [], note?.verse ?? null);
    },
    [previewNotes],
  );
  const previewVerse = useCallback(
    (verseNumber: number | null) =>
      previewNotes(verseNumber === null ? [] : latest.current.notesAt(verseNumber), verseNumber),
    [previewNotes],
  );
  const citationOf = (first: number, last: number, abbreviation: string) =>
    panel.shortCitation.replace("{reference}", referenceOf(first, last)).replace("{edition}", abbreviation);
  const placedIds = new Set(chapterNotes.map((note) => note.id));
  const sourceCitation = panel.shortCitation
    .replace("{reference}", `${panel.bookName} ${panel.chapter}`)
    .replace("{edition}", selected.abbreviation);
  const listedNotes = notes.ofChapter.map((note) => {
    const card = cards.find((entry) => entry.id === note.id);
    const abbreviation =
      views.find((candidate) => candidate.id === note.translationId)?.abbreviation ?? selected.abbreviation;
    if (note.scope === "source") {
      return {
        id: note.id,
        verse: null,
        place: `${panel.bookName} ${panel.chapter}`,
        text: note.text,
        date: dateLabel(note.updatedAt),
        at: note.updatedAt,
        citation: `${note.text} ${sourceCitation}`,
        scope: note.scope,
        anchor: null,
        lost: false,
      };
    }
    const first = note.verse ?? 0;
    const place = card?.place ?? nbspBeforeDigits(referenceOf(first, note.verseTo ?? first));
    return {
      id: note.id,
      verse: first,
      place,
      text: note.text,
      date: card?.date ?? dateLabel(note.updatedAt),
      at: note.updatedAt,
      citation: `${note.text} ${citationOf(first, note.verseTo ?? first, abbreviation)}`,
      scope: note.scope,
      anchor: note.quote ? clippedQuote(note.quote) : null,
      lost: !placedIds.has(note.id),
    };
  });
  const listedHighlights = [
    { view: selected, list: highlights.list },
    ...(secondView ? [{ view: secondView, list: highlightsSecond.list }] : []),
  ]
    .flatMap(({ view, list }) =>
      list.flatMap((entry) => {
        const source = view.verses.find((candidate) => candidate.verse === entry.verse);
        if (!source) return [];
        const quote = source.text.slice(entry.from, entry.to);
        return [
          {
            id: entry.id,
            verse: entry.verse,
            place: nbspBeforeDigits(referenceOf(entry.verse, entry.verse)),
            text: quote,
            date: dateLabel(entry.at),
            at: entry.at,
            color: entry.color,
            citation: `«${quote}» ${citationOf(entry.verse, entry.verse, view.abbreviation)}`,
          },
        ];
      }),
    )
    .sort((a, b) => a.verse - b.verse || a.at - b.at);
  useEffect(() => {
    const release = subscribeYourNotes(() => {
      if (!isYourNotesOpen()) return;
      setPicked(null);
      setOpenCommentary(null);
    });
    return release;
  }, []);
  const topOf = useCallback((root: HTMLElement, number: string) => verseTop(root, number, idPrefix), [idPrefix]);
  const openCard = (id: string, element: HTMLElement) => {
    const note = chapterNotes.find((candidate) => candidate.id === id);
    if (!note || note.verse === null) return;
    open(note.verse, false, element);
    notes.openExisting(note);
  };

  return (
    <>
      {passage ? null : (
        <>
          <p className="title-part title-part-2 mt-2.5 mb-0 text-reader-note text-ink-3">{selected.name}</p>
          {deuteroNotice ? <p className={`title-part title-part-3 ${noteClassName}`}>{deuteroNotice}</p> : null}
          {redIsOurs ? <RedNotice text={panel.redNotice} /> : null}
          {differs ? (
            <p role="note" className={noteClassName}>
              {numberingNote
                .replace("{abbreviation}", selected.abbreviation)
                .replace("{reference}", defaultView.abbreviation)}
            </p>
          ) : null}
          <YourNotesButton
            label={panel.yourNotes.button}
            book={bookId}
            chapter={panel.chapter}
            className="mt-2 -ml-2.5 border border-rule-2 sm:hidden"
          />
          {panel.ask ? (
            <AskButton
              label={panel.ask.label}
              keyHint={panel.ask.keyHint}
              className="mt-2 ml-2 border border-rule-2 sm:hidden"
            />
          ) : null}
        </>
      )}
      <ChapterText
        passage={passage}
        editionName={selected.name}
        second={second}
        heads={
          second ? (
            <>
              <ColumnHead
                label={panel.columnHeads.first}
                abbreviation={selected.abbreviation}
                name={selected.name}
                options={pickerOptions}
                value={selected.id}
                onChoose={changeFirst}
                text={panel.columnHeads}
              />
              <ColumnHead
                label={panel.columnHeads.second}
                abbreviation={second.abbreviation}
                name={second.name}
                options={pickerOptions}
                value={secondView?.id ?? ""}
                onChoose={changeSecond}
                text={panel.columnHeads}
              />
            </>
          ) : null
        }
        verses={selected.verses}
        structure={selected.structure}
        lang={selected.language}
        selected={inSecond ? null : verse}
        selectedSecond={inSecond ? verse : null}
        rootRef={textRoot}
        idPrefix={idPrefix}
        segmentsOf={(entry) => highlights.segmentsFor(entry.verse, entry.text.length)}
        secondSegmentsOf={highlightsSecond.segmentsFor}
        noteMarkOf={noteMarkOf}
        previewed={previewed}
        onPreview={previewVerse}
        cardsShown={verse === null && !yourOpen && !askOpen && !sideLayout && !commentaryOpen}
        headingMarkOf={reading.headingMarkOf}
        verseMarkOf={reading.verseMarkOf}
        cards={
          sideLayout ? null : (
            <NoteCards
              label={panel.notes.cardsLabel}
              cards={cards}
              hidden={verse !== null || yourOpen || askOpen || commentaryOpen}
              rootRef={textRoot}
              topOf={topOf}
              onOpen={openCard}
              onPreview={previewNote}
              previewed={previewed}
            />
          )
        }
        onMark={(number, element) => open(number, false, element)}
        onSelect={select}
        onSelectSecond={selectSecond}
      />
      {passage ? null : (
        <ReadMarker
          book={bookId}
          chapter={panel.chapter}
          lastId={`${idPrefix}v-${selected.verses[selected.verses.length - 1]?.verse ?? 1}`}
          text={panel.read}
          alreadyRead={chapterRead}
          showUndo={undoState.show}
        />
      )}
      {live ? (
        <>
          <VersePanel
            open={verse !== null}
            reference={reference}
            citation={citation}
            verse={verse}
            text={panel.text}
            focusOnOpen={byKeyboard}
            highlight={{
              text: panel.highlight,
              current: verse === null ? null : contextHighlights.chosenOfVerse(verse),
              canRemove: verse !== null && contextHighlights.hasHighlightOnVerse(verse),
              onPick: (color) => {
                const entry = contextView.verses.find((candidate) => candidate.verse === verse);
                if (verse !== null && entry)
                  contextHighlights.apply([{ verse, from: 0, to: entry.text.length }], color);
              },
              onRemove: () => {
                if (verse !== null) contextHighlights.removeVerse(verse);
              },
            }}
            noteLabel={panel.notes.add}
            onNote={() => {
              if (verse !== null) {
                notes.openNew({
                  scope: "unit",
                  verse,
                  verseTo: verse,
                  from: null,
                  to: null,
                  quote: null,
                  ...(inSecond ? { translationId: contextView.id } : {}),
                });
              }
            }}
            onClose={close}
            link={() => `${location.origin}${href}#v-${verse}`}
            detail={
              verse === null || selected.verses.some((entry) => entry.verse === verse && entry.label !== undefined)
                ? undefined
                : {
                    href: `${href}/${verse}`,
                    from: { href: `${href}#v-${verse}`, label: `${panel.bookName} ${panel.chapter}` },
                  }
            }
            sections={sections}
            forceSection={editor ? "notes" : null}
          />
          {reading.panel}
          <YourNotesPanel
            open={yourOpen && active}
            text={panel.yourNotes}
            editorText={panel.notes}
            closeLabel={panel.text.close}
            sourceNote={notes.source ? { text: notes.source.text, updatedAt: notes.source.updatedAt } : null}
            dateLabel={dateLabel}
            onSaveSource={notes.saveSource}
            onDeleteSource={notes.removeSource}
            notes={listedNotes}
            highlights={listedHighlights}
            colorNames={panel.highlight.colors}
            heading={`${panel.bookName} ${panel.chapter}`}
            onOpenNote={(id) => {
              const note = notes.ofChapter.find((candidate) => candidate.id === id);
              if (!note || note.verse === null) return;
              open(note.verse, false, null);
              notes.openExisting(note);
            }}
            onOpenHighlight={(number) => goToUnit(`${idPrefix}v-${number}`)}
            onClose={() => setYourNotesOpen(false)}
          />
          {deletingCard ? (
            <DeleteDialog
              place={deletingCard.place}
              excerpt={deleteExcerpt(deletingCard.text)}
              text={panel.notes.delete}
              onCancel={() => setDeleting(null)}
              onConfirm={() => {
                notes.remove(deletingCard.id);
                setDeleting(null);
                requestAnimationFrame(() => opener.current?.focus({ preventScroll: true }));
              }}
            />
          ) : null}
          <SelectionToolbar
            rootRef={textRoot}
            text={{ ...panel.toolbar, highlight: panel.highlight }}
            isMarked={(ranges) => highlightsOf(ranges).isMarked(ranges)}
            lastColor={highlights.lastColor}
            chosenIn={(ranges) => highlightsOf(ranges).chosenIn(ranges)}
            hasHighlightIn={(ranges) => highlightsOf(ranges).hasHighlightIn(ranges)}
            citation={selectionCitation}
            onHighlight={(ranges, color) => highlightsOf(ranges).apply(ranges, color)}
            onRemove={(ranges) => highlightsOf(ranges).remove(ranges)}
            onNote={noteOnWords}
            onAsk={(selection) => {
              const first = selection.ranges[0]?.verse ?? 0;
              const last = selection.ranges[selection.ranges.length - 1]?.verse ?? first;
              openAskDrawer({
                pill: {
                  reference: referenceOf(first, last),
                  text: selection.text,
                  unit: { prefix: idPrefix, verse: first },
                },
                focus: fieldOnOpen(),
              });
            }}
          />
          <UndoBar
            open={undoState.undo?.open ?? false}
            message={undoState.undo?.message ?? ""}
            token={undoState.undo?.token ?? 0}
            actionLabel={panel.highlight.undo}
            onAction={() => {
              undoState.undo?.restore();
              undoState.expire();
            }}
            onExpire={undoState.expire}
          />
        </>
      ) : null}
    </>
  );
}
