import { toHijri } from '@/lib/hijri';

import type { Season } from './tokens';

/**
 * Which of the three themings a person has switched on. All of them are the user's call
 * and none is inferred: the app covers four districts, Zanskar among them, and deciding
 * from someone's village that they mourn Muharram or celebrate Eid would be a guess
 * about their faith made by a piece of software.
 */
export type SeasonPrefs = {
  /** Winter, blossom and summer palettes. */
  seasons: boolean;
  /** The month of Muharram, in black. */
  muharram: boolean;
  /** Eid al-Fitr and Eid al-Adha. */
  eid: boolean;
};

export const DEFAULT_SEASON_PREFS: SeasonPrefs = {
  seasons: true,
  muharram: false,
  eid: false,
};

/**
 * The Gregorian half. September to November is deliberately absent: Suru Dawn is already
 * an autumn palette — warm parchment, apricot, poplar — so a fourth season would be a
 * near-copy of the base and one more thing to keep through the contrast floors.
 */
function seasonOfYear(month: number): Season {
  if (month === 11 || month <= 1) return 'winter'; // Dec–Feb
  if (month <= 4) return 'bloom'; // Mar–May, the orchards
  if (month <= 7) return 'summer'; // Jun–Aug
  return 'base'; // Sep–Nov
}

/** Eid al-Fitr is 1 Shawwal; Eid al-Adha is 10 Dhul Hijjah. Both run their three days. */
function isEid(month: number, day: number): boolean {
  if (month === 10 && day >= 1 && day <= 3) return true;
  if (month === 12 && day >= 10 && day <= 13) return true;
  return false;
}

/**
 * The season to draw, given the day and the district's own moon-sighting correction.
 *
 * `offsetDays` is not optional in spirit even though it defaults: Muharram and Eid begin
 * when the moon is seen, not when a table says so, which is the whole reason
 * `my_hijri_offset()` exists. Resolving this from an uncorrected date would turn the app
 * black a day early, in a place where everyone knows which day it is.
 *
 * An observance wins over a season, and Muharram wins over Eid — they cannot overlap,
 * but the order is written down rather than left to the reader.
 */
export function resolveSeason(
  now: Date,
  offsetDays: number,
  prefs: SeasonPrefs,
): Season {
  const hijri = toHijri(now, offsetDays);

  if (prefs.muharram && hijri.month === 1) return 'muharram';
  if (prefs.eid && isEid(hijri.month, hijri.day)) return 'eid';
  if (prefs.seasons) return seasonOfYear(now.getMonth());
  return 'base';
}
