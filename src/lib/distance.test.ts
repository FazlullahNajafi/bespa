import { HERE_METRES, formatDistance, mapsLink, metresBetween, shareableMapsLink } from './distance';

// Kargil town and Minjee, about 10 km apart on the Suru road.
const KARGIL = { lat: 34.5539, lon: 76.1313 };
const MINJEE = { lat: 34.4817, lon: 76.0889 };

describe('how far away', () => {
  it('measures a real pair of villages', () => {
    const km = metresBetween(KARGIL, MINJEE) / 1000;
    expect(km).toBeGreaterThan(8);
    expect(km).toBeLessThan(12);
  });

  it('is zero for the same point, and symmetric', () => {
    expect(metresBetween(KARGIL, KARGIL)).toBeCloseTo(0, 6);
    expect(metresBetween(KARGIL, MINJEE)).toBeCloseTo(metresBetween(MINJEE, KARGIL), 6);
  });

  it('does not return NaN for antipodes, where a naive sqrt rounds past 1', () => {
    // asin(1.0000000000000002) is NaN, and a NaN distance renders as "NaN km".
    expect(metresBetween({ lat: 0, lon: 0 }, { lat: 0, lon: 180 })).toBeGreaterThan(0);
  });
});

describe('the "here" threshold', () => {
  it('is wider than a GPS fix is accurate, so the board does not claim a doorstep', () => {
    expect(HERE_METRES).toBeGreaterThanOrEqual(100);
  });

  it('still rounds hard above it', () => {
    expect(formatDistance(327)).toEqual({ value: '350', unit: 'm' });
    expect(formatDistance(2340)).toEqual({ value: '2.3', unit: 'km' });
  });
});

describe('opening it somewhere else', () => {
  it('builds a geo: link with a dropped pin, so an offline map app can take it', () => {
    expect(mapsLink(KARGIL)).toBe('geo:34.553900,76.131300?q=34.553900,76.131300');
  });

  it('escapes a label rather than breaking the URL on a space', () => {
    expect(mapsLink(KARGIL, 'Kargil to Minjee')).toContain('Kargil%20to%20Minjee');
  });

  it('shares an https link, because geo: is not linkified in a message', () => {
    expect(shareableMapsLink(KARGIL)).toMatch(/^https:\/\/www\.google\.com\/maps/);
  });
});
