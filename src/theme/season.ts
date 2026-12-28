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

// ---------------------------------------------------------------------------
// When an observance is in season
// ---------------------------------------------------------------------------

export type Observance = 'muharram' | 'eid';

/**
 * The observance a Hijri date falls in, if any.
 *
 * Muharram is the whole month (spec 03.6, decided 2026-12-27) rather than the ten days
 * to Ashura: mourning in Kargil does not stop on the 11th.
 *
 * Eid is the two Eids and nothing between them — 1–3 Shawwal and 10–13 Dhul-Hijjah.
 */
export function observanceOn(hijri: { month: number; day: number }): Observance | null {
  if (hijri.month === 1) return 'muharram';
  if (hijri.month === 10 && hijri.day <= 3) return 'eid';
  if (hijri.month === 12 && hijri.day >= 10 && hijri.day <= 13) return 'eid';
  return null;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Whether an observance's theme may be chosen today.
 *
 * **Padded by a day on each side**, and the padding is the point rather than slack.
 * This runs on the arithmetic calendar, while Kargil keeps the one its own sighting
 * gives — the correction `my_hijri_offset()` exists for, which this cannot reach from
 * inside a provider that sits above the query client. A whole day of padding is wider
 * than any offset the committee has ever set, so the window cannot close while the
 * month is still being kept. An Islamic day also begins at sunset, so the evening
 * before is already the day, and a theme that arrives then is early by the clock and
 * on time by the practice.
 *
 * Being open a day late at the far end costs a reader nothing. Being shut on Ashura
 * would be the whole feature failing on the one day it is for.
 */
export function observanceOpen(
  now: Date,
  which: Observance,
  toHijri: (d: Date) => { month: number; day: number },
): boolean {
  const ms = now.getTime();
  return [ms - DAY_MS, ms, ms + DAY_MS].some(
    (t) => observanceOn(toHijri(new Date(t))) === which,
  );
}
