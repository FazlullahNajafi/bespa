import type { TFunction } from 'i18next';

import en from '@/i18n/en.json';
import { HIJRI_MONTHS, formatHijri, fromHijri, hijriMonthLength, toHijri } from './hijri';

/**
 * The Hijri arithmetic, and the offset that is the whole reason it is ours.
 *
 * **These are the tabular dates, not observed ones.** Spec 05.2 is explicit that the two
 * differ, and that the difference is what `offsetDays` exists to close — so a test that
 * asserted the day Kargil actually kept Eid would be asserting the wrong layer. What is
 * checked here is that the arithmetic is self-consistent, that a round trip returns what
 * it was given, and that an offset moves the date by exactly the days it names.
 *
 * The anchors are the calendar's own definition rather than a converter's output: the
 * epoch, the 30-year cycle, the month lengths. A borrowed table would only prove we had
 * copied it.
 *
 * **What is still owed:** dates from a local scholar for this month and next, which spec
 * 09's Phase 2 exit criterion requires. Until those exist, nothing here proves the app
 * prints the day anyone in the valley will keep — only that the correction has somewhere
 * to apply.
 */

describe('the tabular Hijri calendar', () => {
  it('starts at its own epoch', () => {
    // 1 Muharram 1 AH is 16 July 622 — in the **Julian** calendar, which is how every
    // source states it. `Date` is proleptic Gregorian, and in the 7th century the two are
    // three days apart, so the same instant is 19 July here. Getting this wrong shifts
    // every date in the app by three days while each individual conversion still looks
    // self-consistent, which is why the epoch is asserted at all.
    expect(toHijri(new Date(622, 6, 19))).toEqual({ year: 1, month: 1, day: 1 });
  });

  it('alternates 30 and 29 day months', () => {
    expect(hijriMonthLength(1446, 1)).toBe(30);
    expect(hijriMonthLength(1446, 2)).toBe(29);
    expect(hijriMonthLength(1446, 11)).toBe(30);
  });

  it('gives the twelfth month a thirtieth day in a leap year only', () => {
    // 1447 is the 7th year of its 30-year cycle, which is a leap year; 1446 is the 6th.
    expect(hijriMonthLength(1447, 12)).toBe(30);
    expect(hijriMonthLength(1446, 12)).toBe(29);
  });

  it('round-trips every month boundary of a year', () => {
    for (let month = 1; month <= 12; month += 1) {
      for (const day of [1, hijriMonthLength(1447, month)]) {
        const hijri = { year: 1447, month, day };
        expect(toHijri(fromHijri(hijri))).toEqual(hijri);
      }
    }
  });

  it('round-trips a run of Gregorian days without losing one', () => {
    const start = new Date(2026, 11, 1);
    for (let i = 0; i < 400; i += 1) {
      const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
      const back = fromHijri(toHijri(date));
      expect(back.toDateString()).toBe(date.toDateString());
    }
  });

  it('advances exactly one Hijri day for each Gregorian day', () => {
    let previous = toHijri(new Date(2026, 0, 1));
    for (let i = 1; i < 800; i += 1) {
      const next = toHijri(new Date(2026, 0, 1 + i));
      const rolled = next.day === 1 && previous.day >= 29;
      expect(rolled || next.day === previous.day + 1).toBe(true);
      previous = next;
    }
  });
});

describe('the district offset', () => {
  const day = new Date(2026, 11, 15);

  it('shifts the date by the days it names, in the right direction', () => {
    const plain = toHijri(day, 0);
    // A month seen later than the table says means today is earlier in that month.
    const later = toHijri(day, 1);
    const earlier = toHijri(day, -1);

    expect(later.day).toBe(plain.day - 1);
    expect(earlier.day).toBe(plain.day + 1);
  });

  it('is undone by converting back with the same offset', () => {
    for (const offset of [-2, -1, 0, 1, 2]) {
      const back = fromHijri(toHijri(day, offset), offset);
      expect(back.toDateString()).toBe(day.toDateString());
    }
  });

  it('moves a month boundary rather than a single date', () => {
    // The point of correcting at the day-count: every date after the boundary follows,
    // so a corrected Ramadan does not leave the day after it uncorrected.
    const shifted = Array.from({ length: 40 }, (_, i) =>
      toHijri(new Date(2026, 11, 1 + i), 2),
    );
    const plain = Array.from({ length: 40 }, (_, i) => toHijri(new Date(2026, 11, 1 + i)));

    expect(shifted.every((h, i) => h.day !== plain[i].day || h.month !== plain[i].month))
      .toBe(true);
  });
});

describe('formatting', () => {
  // A stand-in for the real translator, resolving `calendar.hijriMonth.N` out of the
  // English source list. Asserting against i18next itself would be testing i18next; the
  // thing worth pinning is that the month number picks the right name and that nothing
  // drops the year.
  const t = ((key: string) =>
    HIJRI_MONTHS[Number(key.split('.').pop()) - 1]) as unknown as TFunction;

  it('always carries the year, because a month alone is ambiguous', () => {
    expect(formatHijri({ year: 1448, month: 7, day: 12 }, t)).toBe('12 Rajab 1448');
  });

  it('names the months as they are said here', () => {
    expect(formatHijri({ year: 1448, month: 9, day: 1 }, t)).toContain('Ramadan');
    expect(formatHijri({ year: 1448, month: 12, day: 10 }, t)).toContain('Dhu al-Hijjah');
  });

  it('has a translation key for every month it can produce', () => {
    // A missing key renders as the key itself — `calendar.hijriMonth.11` printed where
    // Dhu al-Qa'dah should be. Twelve is not many; check all of them.
    for (let month = 1; month <= 12; month += 1) {
      expect(en.calendar.hijriMonth[String(month) as keyof typeof en.calendar.hijriMonth])
        .toBe(HIJRI_MONTHS[month - 1]);
    }
  });
});
