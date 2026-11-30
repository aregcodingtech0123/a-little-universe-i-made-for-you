/** Foreground flakes are few and large; never more than this many. */
export const SNOW_FOREGROUND_CAP = 8;

/**
 * Split a snow budget into [background, midground, foreground].
 * 70 → [26, 38, 6], 130 → [48, 74, 8]. The sum always equals the (whole, non-negative)
 * budget, no tier is negative, the foreground never exceeds the cap and every particle
 * left over goes to the midground.
 */
export function splitSnowCount(total: number): readonly [number, number, number] {
  const n = Number.isFinite(total) ? Math.max(0, Math.floor(total)) : 0;
  const foreground = Math.min(SNOW_FOREGROUND_CAP, Math.round(n * 0.086), n);
  const background = Math.min(Math.round(n * 0.37), n - foreground);
  const midground = n - background - foreground;
  return [background, midground, foreground] as const;
}
