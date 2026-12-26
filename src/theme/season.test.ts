/**
 * The season decides what colour the whole app is, from a date and a moon-sighting
 * correction, and it is wrong in ways nobody would report as a bug — an app that turns
 * black a day early for Muharram looks like a decision, not a defect.
 *
 * Two things in particular are asserted because they are quiet. The offset has to reach
 * the resolver, or the month boundary lands on the arithmetic's day rather than the
 * district's. And an observance a person has not switched on must never appear: the app
 * covers Buddhist villages in Zanskar, and theming their phone for Muharram because the
 * calendar says so would be the app telling them what they observe.
 */

import { fromHijri } from '@/lib/hijri';

import { DEFAULT_SEASON_PREFS, resolveSeason, type SeasonPrefs } from './season';
import { SEASONS } from './tokens';

const ALL: SeasonPrefs = { seasons: true, muharram: true, eid: true };
const OFF: SeasonPrefs = { seasons: false, muharram: false, eid: false };

/** A Gregorian date for a Hijri one, so the tests read as the dates they mean. */
const on = (year: number, month: number, day: number, offset = 0) =>
  fromHijri({ year, month, day }, offset);

describe('the Gregorian seasons', () => {
  const cases: [number, string][] = [
    [0, 'winter'],
    [1, 'winter'],
    [2, 'bloom'],
    [4, 'bloom'],
    [5, 'summer'],
    [7, 'summer'],
    [8, 'base'],
    [10, 'base'],
    [11, 'winter'],
  ];

  it.each(cases)('month index %i is %s', (monthIndex, expected) => {
    const date = new Date(2027, monthIndex, 15);
    expect(resolveSeason(date, 0, { ...OFF, seasons: true })).toBe(expected);
  });

  it('leaves September to November on the base palette', () => {
    // Suru Dawn is already autumn. Asserted so that adding a fourth season is a
    // decision someone makes, not something that quietly happens.
    expect(resolveSeason(new Date(2027, 9, 1), 0, ALL)).toBe('base');
  });
});

describe('observances only when they are switched on', () => {
  it('draws Muharram for the whole month, not only Ashura', () => {
    for (const day of [1, 10, 20, 29]) {
      expect(resolveSeason(on(1449, 1, day), 0, ALL)).toBe('muharram');
    }
  });

  it('leaves Muharram alone for someone who has not asked for it', () => {
    const ashura = on(1449, 1, 10);
    expect(resolveSeason(ashura, 0, { ...ALL, muharram: false })).not.toBe('muharram');
  });

  it('draws both Eids and nothing in between', () => {
    expect(resolveSeason(on(1449, 10, 1), 0, ALL)).toBe('eid'); // al-Fitr
    expect(resolveSeason(on(1449, 12, 10), 0, ALL)).toBe('eid'); // al-Adha
    expect(resolveSeason(on(1449, 10, 8), 0, ALL)).not.toBe('eid');
    expect(resolveSeason(on(1449, 12, 20), 0, ALL)).not.toBe('eid');
  });

  it('leaves Eid alone for someone who has not asked for it', () => {
    expect(resolveSeason(on(1449, 10, 1), 0, { ...ALL, eid: false })).not.toBe('eid');
  });

  it('is the base palette with everything off, whatever the date', () => {
    for (const date of [on(1449, 1, 10), on(1449, 10, 1), new Date(2027, 0, 15)]) {
      expect(resolveSeason(date, 0, OFF)).toBe('base');
    }
  });
});

describe("the district's moon sighting", () => {
  /**
   * The day Muharram starts moves with the offset. Without this the resolver would read
   * the arithmetic's calendar and the app would change colour on the wrong evening — the
   * exact error `my_hijri_offset()` exists to correct, and one everyone in Kargil can see.
   */
  it('shifts the start of Muharram by the offset', () => {
    const firstByTheTable = on(1449, 1, 1);
    const dayBefore = new Date(firstByTheTable);
    dayBefore.setDate(dayBefore.getDate() - 1);

    expect(resolveSeason(dayBefore, 0, ALL)).not.toBe('muharram');
    // Sighted a day early, so that same evening is already Muharram.
    expect(resolveSeason(dayBefore, -1, ALL)).toBe('muharram');
  });

  it('can hold Muharram open a day longer at the far edge', () => {
    // A positive offset means the month was seen later than the table says, so the
    // Hijri day for a given evening is one lower — the first of Safar by arithmetic is
    // still Muharram where the moon was sighted late.
    const safarByTheTable = on(1449, 2, 1);
    expect(resolveSeason(safarByTheTable, 0, ALL)).not.toBe('muharram');
    expect(resolveSeason(safarByTheTable, 1, ALL)).toBe('muharram');
  });
});

describe('precedence', () => {
  it('prefers an observance to a season', () => {
    const ashura = on(1449, 1, 10);
    // Whatever month of the year it falls in, mourning is not overwritten by blossom.
    expect(resolveSeason(ashura, 0, ALL)).toBe('muharram');
  });

  it('only ever returns a season the palette defines', () => {
    const dates = [new Date(2027, 0, 1), on(1449, 1, 5), on(1449, 10, 2)];
    for (const date of dates) {
      expect(SEASONS).toContain(resolveSeason(date, 0, ALL));
    }
  });
});

describe('the defaults', () => {
  it('shows the seasons and asks before observing anything', () => {
    expect(DEFAULT_SEASON_PREFS.seasons).toBe(true);
    expect(DEFAULT_SEASON_PREFS.muharram).toBe(false);
    expect(DEFAULT_SEASON_PREFS.eid).toBe(false);
  });
});
