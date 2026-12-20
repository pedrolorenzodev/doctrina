import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizeBibleFile } from "@doctrina/core/bible/normalize-bible";

test("numeric verses become rows", () => {
  const { rows, errors, unsupported } = normalizeBibleFile("x", { "Gen.1.1": "a", "Gen.1.2": "b" });
  assert.equal(rows.length, 2);
  assert.deepEqual(errors, []);
  assert.deepEqual(unsupported, []);
});

test("lettered verses and chapter 0 are set aside, not turned into rows", () => {
  const { rows, errors, unsupported } = normalizeBibleFile("x", {
    "Esth.1.1a": "a",
    "Esth.1.1": "b",
    "Sir.0.1": "c",
    "Acts.8.1b": "d",
  });
  assert.deepEqual(
    rows.map((row) => `${row.book}.${row.chapter}.${row.verse}`),
    ["Esth.1.1"],
  );
  assert.deepEqual(errors, []);
  assert.deepEqual(unsupported, ["Esth.1.1a", "Sir.0.1", "Acts.8.1b"]);
});

test("an unknown book is still an error", () => {
  const { errors } = normalizeBibleFile("x", { "Foo.1.1": "a" });
  assert.equal(errors.length, 1);
});
