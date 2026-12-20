import { getUiText } from "@/content/ui-text/get-ui-text";
import type { Locale } from "@doctrina/core/locale";

export function readerStripText(locale: Locale) {
  const text = getUiText(locale);
  const labels = text.reader;
  return {
    parallelText: {
      label: labels.parallel.label,
      mode: labels.parallel.mode,
      none: labels.parallel.none,
      below: labels.parallel.below,
      side: labels.parallel.side,
      sideNote: labels.parallel.sideNote,
      missing: labels.parallel.missing,
      list: labels.parallel.list,
    },
    textText: {
      mark: labels.textOptions.mark,
      label: labels.textOptions.label,
      size: labels.size,
      settings: labels.textOptions.settings,
      formatGroup: labels.textOptions.formatGroup,
      formats: { lines: labels.textOptions.lines, flow: labels.textOptions.flow },
      locked: labels.parallel.locked,
    },
    pickerText: labels.picker,
    bookPickerText: {
      ...labels.bookPicker,
      chapterOf: text.shell.chapterOf,
      sections: {
        old: text.shell.tree.ot,
        deuterocanon: text.shell.tree.deutero,
        new: text.shell.tree.nt,
      },
    },
  };
}

export function readerPanelText(locale: Locale, ask: { ask: string; keyHint: string }) {
  const labels = getUiText(locale).reader;
  return {
    locale,
    notes: labels.notes,
    text: labels.panel,
    highlight: labels.highlight,
    verseReference: labels.verseReference,
    shortCitation: labels.shortCitation,
    verseRange: labels.verseRange,
    toolbar: { ...labels.toolbar, ask: ask.ask },
    yourNotes: labels.yourNotes,
    commentary: labels.commentary,
    read: labels.read,
    redNotice: labels.redNotice,
    columnHeads: {
      first: labels.picker.label,
      second: labels.parallel.label,
      spanish: labels.picker.spanish,
      english: labels.picker.english,
    },
    ask: { label: ask.ask, keyHint: ask.keyHint },
  };
}
