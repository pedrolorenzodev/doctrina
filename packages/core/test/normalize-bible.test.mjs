import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizeBibleFile } from "@doctrina/core/bible/normalize-bible";

const shape = (rows) =>
  rows.map((row) => `${row.book}.${row.chapter}.${row.verse}${row.label !== undefined ? `=${row.label}` : ""}`);

test("numeric verses become rows in file order", () => {
  const { rows, errors, unsupported } = normalizeBibleFile("x", { "Gen.1.1": "a", "Gen.1.2": "b" });
  assert.deepEqual(shape(rows), ["Gen.1.1", "Gen.1.2"]);
  assert.deepEqual(errors, []);
  assert.deepEqual(unsupported, []);
});

test("a lettered verse takes the plain number when the chapter has no such plain verse", () => {
  const { rows } = normalizeBibleFile("x", { "Acts.8.1b": "b", "Acts.8.2": "c" });
  assert.deepEqual(shape(rows), ["Acts.8.1=1b", "Acts.8.2"]);
});

test("lettered verses beside a plain verse of the same number get their own ids and keep their labels", () => {
  const { rows } = normalizeBibleFile("x", { "Esth.1.1a": "a", "Esth.1.1b": "b", "Esth.1.1": "c" });
  assert.deepEqual(shape(rows), ["Esth.1.1000=1a", "Esth.1.1001=1b", "Esth.1.1"]);
});

test("a display override moves a verse to another chapter and can blank its label", () => {
  const { rows } = normalizeBibleFile(
    "x",
    { "Acts.7.1": "a", "Acts.7.60": "b", "Acts.8.1a": "c", "Bar.6.0": "d", "Bar.6.1": "e" },
    { "Acts.8.1a": { chapter: 7 }, "Bar.6.0": { label: "" } },
  );
  assert.deepEqual(shape(rows), ["Acts.7.1", "Acts.7.60", "Acts.7.1000=1a", "Bar.6.0=", "Bar.6.1"]);
});

test("chapter 0 without an override is set aside", () => {
  const { rows, unsupported } = normalizeBibleFile("x", { "Sir.0.1": "a", "Sir.1.1": "b" });
  assert.deepEqual(shape(rows), ["Sir.1.1"]);
  assert.deepEqual(unsupported, ["Sir.0.1"]);
});

test("a prologue moved into chapter 1 keeps its printed numbers as labels", () => {
  const { rows } = normalizeBibleFile(
    "x",
    { "Sir.0.1": "a", "Sir.0.2": "b", "Sir.1.1": "c" },
    {
      "Sir.0.1": { chapter: 1 },
      "Sir.0.2": { chapter: 1 },
    },
  );
  assert.deepEqual(shape(rows), ["Sir.1.1000=1", "Sir.1.1001=2", "Sir.1.1"]);
});

test("an unknown book is still an error", () => {
  const { errors } = normalizeBibleFile("x", { "Foo.1.1": "a" });
  assert.equal(errors.length, 1);
});
