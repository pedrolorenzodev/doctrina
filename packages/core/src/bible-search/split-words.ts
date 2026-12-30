export type WordSpan = { word: string; from: number; to: number };

const tableSize = 0x250;
const letterOrDigit = /[\p{L}\p{N}]/u;
const combiningMark = /\p{M}/u;
const apostrophes = new Set([0x27, 0x60, 0xb4, 0x2bc, 0x2018, 0x2019]);

function foldCharacter(char: string): string {
  if (!letterOrDigit.test(char)) return "";
  return char.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

const foldedCharacters = Array.from({ length: tableSize }, (_, code) => foldCharacter(String.fromCharCode(code)));

function foldedAt(text: string, at: number): string {
  const code = text.charCodeAt(at);
  return code < tableSize ? foldedCharacters[code]! : foldCharacter(text.charAt(at));
}

function joinsWord(text: string, at: number): boolean {
  const code = text.charCodeAt(at);
  if (apostrophes.has(code)) return at + 1 < text.length && foldedAt(text, at + 1) !== "";
  return code >= 0x300 && combiningMark.test(text.charAt(at));
}

export function eachWord(text: string, visit: (word: string, from: number, to: number) => void) {
  let word = "";
  let from = 0;
  for (let at = 0; at < text.length; at++) {
    const folded = foldedAt(text, at);
    if (folded !== "") {
      if (word === "") from = at;
      word += folded;
    } else if (word !== "" && !joinsWord(text, at)) {
      visit(word, from, at);
      word = "";
    }
  }
  if (word !== "") visit(word, from, text.length);
}

export function splitWords(text: string): WordSpan[] {
  const spans: WordSpan[] = [];
  eachWord(text, (word, from, to) => spans.push({ word, from, to }));
  return spans;
}
