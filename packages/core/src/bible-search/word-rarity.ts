const commonShare = 0.5;

export function rarity(shareOfVerses: number): number {
  return Math.log(1 + commonShare / Math.max(shareOfVerses, 1e-5));
}
