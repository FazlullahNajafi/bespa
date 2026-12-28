import type { Season } from './tokens';

/**
 * Which palette a theme choice means.
 *
 * This used to be three independent switches — seasons, Muharram, Eid — layered on top
 * of light/dark, and an observance beat a season while Muharram beat Eid. That is one
 * more thing than the screen could explain: two of the three switches changed nothing
 * visible for most of the year, and the order between them had to be written down
 * because no reader could infer it. It is now six choices and you pick one.
 *
 * **`seasonal` is the calendar, and the calendar alone.** It never reaches for Muharram
 * or Eid, which is the same decision as before and for the same reason: the app covers
 * four districts and Zanskar is largely Buddhist, so deciding from the date that
 * somebody mourns or celebrates would be a guess about their faith made by a piece of
 * software. Those two are chosen by the person who keeps them, by name.
 */
export const THEME_SEASONS = {
  system: null,
  light: null,
  dark: null,
  seasonal: 'calendar',
  muharram: 'muharram',
  eid: 'eid',
} as const;

/**
 * The Gregorian half. September to November is deliberately absent: Suru Dawn is already
 * an autumn palette — warm parchment, apricot, poplar — so a fourth season would be a
 * near-copy of the base and one more thing to keep through the contrast floors.
 */
export function seasonOfYear(month: number): Season {
  if (month === 11 || month <= 1) return 'winter'; // Dec–Feb
  if (month <= 4) return 'bloom'; // Mar–May, the orchards
  if (month <= 7) return 'summer'; // Jun–Aug
  return 'base'; // Sep–Nov
}
