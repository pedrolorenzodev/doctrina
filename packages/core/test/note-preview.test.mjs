import { test } from "node:test";
import assert from "node:assert/strict";
import { notePreviewText } from "@doctrina/core/note-preview";

test("a sentence, two blank lines and more text keep their shape", () => {
  assert.equal(notePreviewText("Primera línea\n\n\nSigue aquí"), "Primera línea\n\n\nSigue aquí");
});

test("runs of spaces inside a line are kept", () => {
  assert.equal(notePreviewText("tres palabras juntas    destacada"), "tres palabras juntas    destacada");
});

test("more than two blank lines in a row become two", () => {
  assert.equal(notePreviewText("Uno\n\n\n\n\n\nDos"), "Uno\n\n\nDos");
  assert.equal(notePreviewText("Uno\n  \n\t\n \n\nDos"), "Uno\n\n\nDos");
});

test("blank lines at the start and the end are dropped, indentation of the first line is kept", () => {
  assert.equal(notePreviewText("\n\n  sangría\nfin\n\n  \n"), "  sangría\nfin");
});

test("Windows line breaks count as line breaks", () => {
  assert.equal(notePreviewText("a\r\n\r\n\r\nb"), "a\n\n\nb");
});

test("a note of only spaces stays as it is", () => {
  assert.equal(notePreviewText("   "), "   ");
});
