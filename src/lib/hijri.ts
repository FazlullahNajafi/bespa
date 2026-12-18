import type { TFunction } from 'i18next';

/**
 * Gregorian ↔ Hijri, and the local correction that makes the answer right (spec 05.2).
 *
 * **Why this is sixty lines here rather than a dependency.** Every Hijri library computes
 * a date from a table — Umm al-Qura, or the tabular civil calendar this uses — and spec 05
 * says plainly that such a date *will* disagree with the day Kargil observes, because the
 * month begins when the moon is seen in the valley and not when Riyadh's table says it
 * was. The part that matters is the offset, and no library has it. Owning the arithmetic
 * also means it can be checked against dates a local scholar gives us, which is the only
 * test that counts.
 *
 * The base is the **tabular Islamic calendar, Kuwaiti/civil variant**: a fixed 30-year
 * cycle of 11 leap years, months alternating 30 and 29 days with the twelfth taking an
 * extra day in a leap year. It is arithmetic, not astronomy — reproducible on a phone
 * with no network, which the field demands — and it lands within a day or two of
 * observation, which is exactly the range `offsetDays` is there to close.
 *
 * `offsetDays` comes from `my_hijri_offset()` and is a district's own correction, −2…+2.
 * It shifts the *day the conversion starts from*, so a corrected month boundary moves
 * every date after it rather than only the one being asked about.
 */

/**
 * The Julian Day Number of 1 Muharram 1 AH, civil epoch — 16 July 622 in the Julian
 * calendar, 19 July 622 proleptic Gregorian.
 *
 * Stated as the integer JDN, not the fractional JD 1948439.5 it is usually quoted as.
 * That value is midnight at the *start* of the day; `toJulianDay` below returns the
 * noon-based number, so flooring the fraction lands a day early and shifts the entire
 * calendar by one — self-consistently, which is what makes it hard to notice.
 */
const HIJRI_EPOCH_JDN = 1948440;

/** Leap years within each 30-year cycle, Kuwaiti/civil variant. */
const LEAP_YEARS = [2, 5, 7, 10, 13, 16, 18, 21, 24, 26, 29];

export type HijriDate = {
  year: number;
  /** 1–12. */
  month: number;
  /** 1–30. */
  day: number;
};

/** The months, as they are said here. Transliteration, not translation. */
export const HIJRI_MONTHS = [
  'Muharram',
  'Safar',
  "Rabi' al-Awwal",
  "Rabi' al-Thani",
  'Jumada al-Awwal',
  'Jumada al-Thani',
  'Rajab',
  "Sha'ban",
  'Ramadan',
  'Shawwal',
  "Dhu al-Qa'dah",
  'Dhu al-Hijjah',
] as const;

/**
 * Julian Day Number for a Gregorian date, at noon.
 *
 * Noon rather than midnight on purpose: it keeps the value away from the .5 boundary that
 * turns a rounding error into an off-by-one day, which in this calendar is the difference
 * between fasting and not.
 */
function toJulianDay(year: number, month: number, day: number): number {
  const a = Math.floor((14 - month) / 12);
  const y = year + 4800 - a;
  const m = month + 12 * a - 3;

  return (
    day +
    Math.floor((153 * m + 2) / 5) +
    365 * y +
    Math.floor(y / 4) -
    Math.floor(y / 100) +
    Math.floor(y / 400) -
    32045
  );
}

function fromJulianDay(jdn: number): { year: number; month: number; day: number } {
  const a = jdn + 32044;
  const b = Math.floor((4 * a + 3) / 146097);
  const c = a - Math.floor((146097 * b) / 4);
  const d = Math.floor((4 * c + 3) / 1461);
  const e = c - Math.floor((1461 * d) / 4);
  const m = Math.floor((5 * e + 2) / 153);

  return {
    day: e - Math.floor((153 * m + 2) / 5) + 1,
    month: m + 3 - 12 * Math.floor(m / 10),
    year: 100 * b + d - 4800 + Math.floor(m / 10),
  };
}

function isLeapHijriYear(year: number): boolean {
  // `((year % 30) + 30) % 30` rather than `year % 30`: year 0 and negatives appear when
  // converting dates before the epoch, and JavaScript's % keeps the sign.
  return LEAP_YEARS.includes(((year % 30) + 30) % 30 || 30);
}

/** Days in a Hijri month: 30 and 29 alternating, the twelfth gaining one in a leap year. */
export function hijriMonthLength(year: number, month: number): number {
  if (month === 12 && isLeapHijriYear(year)) return 30;
  return month % 2 === 1 ? 30 : 29;
}

/**
 * The Hijri date for a Gregorian one, corrected by the district's offset.
 *
 * A positive offset means the month was seen *later* than the table says, so the Hijri
 * date for a given day is one lower — which is why the offset is subtracted from the day
 * count rather than added to the result.
 */
export function toHijri(date: Date, offsetDays = 0): HijriDate {
  const jdn =
    toJulianDay(date.getFullYear(), date.getMonth() + 1, date.getDate()) - offsetDays;

  const days = jdn - HIJRI_EPOCH_JDN;
  // 10631 days is one 30-year cycle; 354.367 is the mean year within it.
  const cycle = Math.floor(days / 10631);
  let remaining = days - cycle * 10631;

  let year = 30 * cycle + 1;
  while (remaining >= (isLeapHijriYear(year) ? 355 : 354)) {
    remaining -= isLeapHijriYear(year) ? 355 : 354;
    year += 1;
  }

  let month = 1;
  while (month < 12 && remaining >= hijriMonthLength(year, month)) {
    remaining -= hijriMonthLength(year, month);
    month += 1;
  }

  return { year, month, day: remaining + 1 };
}

/** The Gregorian date a Hijri one falls on, with the same correction applied. */
export function fromHijri(hijri: HijriDate, offsetDays = 0): Date {
  let days = 0;
  for (let y = 1; y < hijri.year; y += 1) days += isLeapHijriYear(y) ? 355 : 354;
  for (let m = 1; m < hijri.month; m += 1) days += hijriMonthLength(hijri.year, m);
  days += hijri.day - 1;

  const { year, month, day } = fromJulianDay(HIJRI_EPOCH_JDN + days + offsetDays);
  return new Date(year, month - 1, day);
}

/**
 * `12 Rajab 1448`, or `12 رجب 1448`. The year is always shown: a Hijri month alone is
 * ambiguous.
 *
 * The translator is passed in rather than the names being read from `HIJRI_MONTHS`,
 * because a Hijri date half in Latin inside an Urdu sentence is not a small blemish
 * here — these are the months people name the year by. `HIJRI_MONTHS` stays as the
 * English source the i18n keys are generated from, and as what the tests assert.
 */
export function formatHijri(hijri: HijriDate, t: TFunction): string {
  return `${hijri.day} ${t(`calendar.hijriMonth.${hijri.month}`)} ${hijri.year}`;
}
