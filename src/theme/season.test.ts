import { observanceOn, observanceOpen, seasonOfYear, THEME_SEASONS } from './season';
import { SEASONS, SEASONS_FORCING_DARK } from './tokens';

/**
 * What is left of the season logic once the three switches became six choices.
 *
 * The file this replaces tested a good deal more: that an observance beat a season,
 * that Muharram beat Eid, that the district's moon-sighting offset moved the start of
 * Muharram by a day, and that nothing observed anything until its owner said so. None
 * of that has a place now. A theme is picked by name, so there is no precedence to
 * resolve, and no date decides whether somebody is mourning — which was the point of
 * the offset here.
 *
 * **The offset itself is not gone**, it simply no longer colours the app: `toHijri` and
 * `my_hijri_offset` still date the calendar, where being a day out is a mistake a
 * reader can see. Deleting them because the theme stopped calling them would have
 * thrown away the part that was load-bearing.
 */

describe('the Gregorian seasons', () => {
  it('is winter from December to February', () => {
    expect(seasonOfYear(11)).toBe('winter'); // December
    expect(seasonOfYear(0)).toBe('winter');
    expect(seasonOfYear(1)).toBe('winter');
  });

  it('is blossom from March to May, when the orchards flower', () => {
    expect(seasonOfYear(2)).toBe('bloom');
    expect(seasonOfYear(4)).toBe('bloom');
  });

  it('is summer from June to August', () => {
    expect(seasonOfYear(5)).toBe('summer');
    expect(seasonOfYear(7)).toBe('summer');
  });

  /**
   * Not an oversight. Suru Dawn is already an autumn palette — warm parchment, apricot,
   * poplar — so a fourth season would be a near-copy of the base, and one more set of
   * hexes to carry through the contrast floors for no visible gain.
   */
  it('leaves September to November on the base palette', () => {
    expect(seasonOfYear(8)).toBe('base');
    expect(seasonOfYear(9)).toBe('base');
    expect(seasonOfYear(10)).toBe('base');
  });

  it('only ever returns a season the palette defines', () => {
    for (let month = 0; month < 12; month += 1) {
      expect(SEASONS).toContain(seasonOfYear(month));
    }
  });
});

describe('what each choice means', () => {
  it('leaves light, dark and the phone on the base palette', () => {
    expect(THEME_SEASONS.system).toBeNull();
    expect(THEME_SEASONS.light).toBeNull();
    expect(THEME_SEASONS.dark).toBeNull();
  });

  /**
   * `seasonal` is the calendar and the calendar alone. It must never reach for Muharram
   * or Eid: the app covers four districts and Zanskar is largely Buddhist, so deciding
   * from the date that somebody mourns or celebrates would be a guess about their faith
   * made by software. The two observances are chosen by name, by the person who keeps
   * them — which is the same decision the three switches encoded, carried over.
   */
  it('keeps the observances out of the calendar choice', () => {
    expect(THEME_SEASONS.seasonal).toBe('calendar');
    expect(THEME_SEASONS.muharram).toBe('muharram');
    expect(THEME_SEASONS.eid).toBe('eid');
  });

  it('still forces dark for Muharram and nothing else', () => {
    expect(SEASONS_FORCING_DARK).toEqual(['muharram']);
  });
});

describe('when an observance may be chosen', () => {
  // A plain arithmetic stand-in: the real `toHijri` is tested in `lib/hijri.test.ts`,
  // and what matters here is the window, not the conversion.
  const on = (month: number, day: number) => () => ({ month, day });

  it('offers Muharram for the whole month, not only to Ashura', () => {
    expect(observanceOn({ month: 1, day: 1 })).toBe('muharram');
    expect(observanceOn({ month: 1, day: 10 })).toBe('muharram');
    expect(observanceOn({ month: 1, day: 29 })).toBe('muharram');
  });

  it('offers Eid on both Eids and nothing between them', () => {
    expect(observanceOn({ month: 10, day: 1 })).toBe('eid'); // al-Fitr
    expect(observanceOn({ month: 10, day: 3 })).toBe('eid');
    expect(observanceOn({ month: 10, day: 4 })).toBeNull();
    expect(observanceOn({ month: 12, day: 10 })).toBe('eid'); // al-Adha
    expect(observanceOn({ month: 12, day: 13 })).toBe('eid');
    expect(observanceOn({ month: 12, day: 9 })).toBeNull();
  });

  it('offers nothing in an ordinary month', () => {
    expect(observanceOn({ month: 5, day: 14 })).toBeNull();
    expect(observanceOn({ month: 2, day: 1 })).toBeNull();
  });

  /**
   * The padding is the point, not slack. This runs on the arithmetic calendar while
   * Kargil keeps the one its own sighting gives, and an Islamic day begins at sunset.
   * Shut on Ashura would be the feature failing on the day it exists for.
   */
  it('opens a day early, so a sighting a day out cannot shut it', () => {
    // Arithmetic says the last day of Dhul-Hijjah; Muharram begins tomorrow.
    expect(observanceOpen(new Date(), 'muharram', on(12, 30))).toBe(false);
    expect(observanceOpen(new Date(), 'muharram', on(1, 1))).toBe(true);
  });

  it('is shut in an ordinary month', () => {
    expect(observanceOpen(new Date(), 'muharram', on(6, 12))).toBe(false);
    expect(observanceOpen(new Date(), 'eid', on(6, 12))).toBe(false);
  });

  it('does not open one observance for the other', () => {
    expect(observanceOpen(new Date(), 'eid', on(1, 5))).toBe(false);
    expect(observanceOpen(new Date(), 'muharram', on(10, 2))).toBe(false);
  });
});
