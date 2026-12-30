const letterA = 97;
const vowels = new Set("aeiouy");
const soundAlike = ["bv", "scz", "iy", "kqc", "gj", "nm"].map((letters) => new Set(letters));
const letterH = 104;
const softCost = 0.5;

export function letterMask(word: string): number {
  let mask = 0;
  for (let at = 0; at < word.length; at++) {
    const letter = word.charCodeAt(at) - letterA;
    if (letter >= 0 && letter < 26) mask |= 1 << letter;
  }
  return mask;
}

export function bitCount(mask: number): number {
  let bits = mask - ((mask >>> 1) & 0x55555555);
  bits = (bits & 0x33333333) + ((bits >>> 2) & 0x33333333);
  return (((bits + (bits >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24;
}

export function typoAllowance(length: number): number {
  if (length < 4) return 0;
  return length < 8 ? 1 : 2;
}

const swapCosts = Array.from({ length: 26 * 26 }, (_, pair) => {
  const a = String.fromCharCode(letterA + Math.floor(pair / 26));
  const b = String.fromCharCode(letterA + (pair % 26));
  if (a === b) return 0;
  if (vowels.has(a) && vowels.has(b)) return softCost;
  return soundAlike.some((letters) => letters.has(a) && letters.has(b)) ? softCost : 1;
});

function swapCost(a: number, b: number): number {
  if (a === b) return 0;
  const [from, to] = [a - letterA, b - letterA];
  return from >= 0 && from < 26 && to >= 0 && to < 26 ? swapCosts[from * 26 + to]! : 1;
}

export function startsAlike(typed: string, word: string): boolean {
  const first = typed.charCodeAt(0);
  const other = word.charCodeAt(0);
  return swapCost(first, other) < 1 || typed.charCodeAt(1) === other || first === word.charCodeAt(1);
}

function dropCost(word: string, at: number): number {
  const letter = word.charCodeAt(at);
  return letter === letterH || letter === word.charCodeAt(at - 1) ? softCost : 1;
}

export function typoDistance(typed: string, word: string, limit: number): number {
  let beforePrevious: number[] = [];
  let previous = [0];
  for (let at = 1; at <= word.length; at++) previous.push(previous[at - 1]! + dropCost(word, at - 1));
  for (let row = 1; row <= typed.length; row++) {
    const typedLetter = typed.charCodeAt(row - 1);
    const typedDrop = dropCost(typed, row - 1);
    const current = [previous[0]! + typedDrop];
    let nearest = current[0]!;
    for (let column = 1; column <= word.length; column++) {
      const letter = word.charCodeAt(column - 1);
      let cost = Math.min(
        previous[column]! + typedDrop,
        current[column - 1]! + dropCost(word, column - 1),
        previous[column - 1]! + swapCost(typedLetter, letter),
      );
      if (
        row > 1 &&
        column > 1 &&
        typedLetter === word.charCodeAt(column - 2) &&
        typed.charCodeAt(row - 2) === letter
      ) {
        cost = Math.min(cost, beforePrevious[column - 2]! + 1);
      }
      current.push(cost);
      if (cost < nearest) nearest = cost;
    }
    if (nearest > limit) return nearest;
    beforePrevious = previous;
    previous = current;
  }
  return previous[word.length]!;
}
