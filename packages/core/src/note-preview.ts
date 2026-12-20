const lineBreaks = /\r\n?/g;
const leadingBlankLines = /^(?:[ \t]*\n)+/;
const trailingBlankLines = /(?:\n[ \t]*)+$/;
const longBlankRuns = /\n(?:[ \t]*\n){3,}/g;
const keptBlankRun = "\n\n\n";

export function notePreviewText(text: string): string {
  return text
    .replace(lineBreaks, "\n")
    .replace(leadingBlankLines, "")
    .replace(trailingBlankLines, "")
    .replace(longBlankRuns, keptBlankRun);
}
