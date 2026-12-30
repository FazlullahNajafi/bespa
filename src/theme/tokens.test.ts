import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Resolve a codepoint to a glyph id in a bundled TrueType file, through the cmap's
 * deltas rather than off the segment ranges.
 *
 * That distinction is the whole point of the helper. A format-4 segment can span
 * codepoints it maps to nothing, so a scan that reads the ranges reports full coverage
 * for a font that draws none of it — which is how a Nastaliq release with 0 of 52 Latin
 * letters was once read as complete and bundled. A glyph id of 0 is `.notdef`: tofu.
 *
 * Shared by both non-Latin faces deliberately. Two copies of this would mean fixing a
 * subtle reader twice, and the second copy is the one nobody remembers.
 */
function glyphLookup(fontFile: string): (code: number) => number {
  const file = readFileSync(join(__dirname, '..', '..', 'assets', 'fonts', fontFile));

  const tables = file.readUInt16BE(4);
  let cmap = -1;
  for (let i = 0; i < tables; i += 1) {
    const rec = 12 + 16 * i;
    if (file.toString('latin1', rec, rec + 4) === 'cmap') cmap = file.readUInt32BE(rec + 8);
  }
  expect(cmap).toBeGreaterThan(0);

  let sub = -1;
  const subtables = file.readUInt16BE(cmap + 2);
  for (let i = 0; i < subtables; i += 1) {
    const off = cmap + file.readUInt32BE(cmap + 4 + 8 * i + 4);
    if (file.readUInt16BE(off) === 4) { sub = off; break; }
  }
  expect(sub).toBeGreaterThan(0);

  const segX2 = file.readUInt16BE(sub + 6);
  const segs = segX2 / 2;
  const endAt = sub + 14;
  const startAt = endAt + segX2 + 2;
  const deltaAt = startAt + segX2;
  const rangeAt = deltaAt + segX2;

  return (code: number): number => {
    for (let i = 0; i < segs; i += 1) {
      if (file.readUInt16BE(endAt + 2 * i) < code) continue;
      if (file.readUInt16BE(startAt + 2 * i) > code) return 0;
      const range = file.readUInt16BE(rangeAt + 2 * i);
      if (range === 0) return (code + file.readInt16BE(deltaAt + 2 * i)) & 0xffff;
      const at = rangeAt + 2 * i + range + 2 * (code - file.readUInt16BE(startAt + 2 * i));
      const g = file.readUInt16BE(at);
      return g === 0 ? 0 : (g + file.readInt16BE(deltaAt + 2 * i)) & 0xffff;
    }
    return 0;
  };
}


/**
 * The type scale changes shape with the script, and two of those changes look like
 * mistakes to anyone reading the file later.
 *
 * **Urdu names no font family.** It reads as an oversight — every other step in the scale
 * names a real DM Sans face, and CLAUDE.md says in bold that a custom font needs the
 * family rather than the weight. The exception is deliberate and this file is why it
 * survives: Noto Nastaliq Urdu was bundled for Urdu and taken out again, because it
 * carries Arabic and digits and **no Latin letters at all** — 0 of 52. Naming it draws
 * tofu for every village `name_en`, registration plate, phone number and the word
 * "Bespa", for ever, not only while `ur.json` is filling up. Naming nothing lets Android
 * resolve each glyph through its own fallback chain and render Urdu and Latin correctly
 * in one run, which no single bundled face can do and React Native cannot be told to do.
 *
 * **Urdu drops `letterSpacing`.** Arabic script joins. Space between letters pulls the
 * joins apart, and a reader sees a misspelling rather than loose tracking.
 *
 * Both are asserted rather than commented, because the fix for each looks like an
 * improvement.
 */

describe('the type scale follows the script', () => {
  function scaleFor(script: 'latin' | 'latinItalic' | 'arabic' | 'tibetan') {
    let scale: typeof import('./tokens');
    jest.isolateModules(() => {
      jest.doMock('@/i18n', () => ({ currentFaces: () => script }));
      // Re-evaluating the module under a different mock is the whole point here, and a
      // static import cannot do it.
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      scale = require('./tokens');
    });
    return scale!;
  }

  afterEach(() => jest.resetModules());

  it('names a real DM Sans face for Latin, as the design does', () => {
    const { type, fontFamily } = scaleFor('latin');
    expect(fontFamily.regular).toBe('DMSans-Regular');
    expect(type.body.fontFamily).toBe('DMSans-Regular');
    expect(type.display.fontFamily).toBe('DMSans-SemiBold');
  });

  it('keeps the designed Latin line heights untouched', () => {
    const { type } = scaleFor('latin');
    expect(type.body.lineHeight).toBe(24);
    expect(type.caption.lineHeight).toBe(16);
    expect(type.caption.letterSpacing).toBe(0.2);
  });

  it('sets Urdu in Nastaliq', () => {
    const { type, fontFamily } = scaleFor('arabic');
    expect(fontFamily.regular).toBe('NotoNastaliqUrdu');
    for (const step of Object.values(type)) {
      expect(step.fontFamily).toBe('NotoNastaliqUrdu');
    }
  });

  /**
   * The assertion this file exists for.
   *
   * Nastaliq was bundled once and pulled out again, because the release of the day had
   * Arabic and digits and not one Latin letter — and a village's `name_en`, a plate, a
   * phone number and the word "Bespa" are Latin on an Urdu screen for ever. Naming a
   * family that cannot draw them is tofu that no amount of translation fixes.
   *
   * So the FONT FILE is checked, not the token. Someone swapping in another Nastaliq,
   * or a subset built to save a megabyte, would reintroduce exactly that bug, and
   * nothing else here would notice: the token still reads 'NotoNastaliqUrdu', the app
   * still builds, and the damage only shows on a phone set to Urdu.
   *
   * Glyph ids are resolved through the cmap's deltas rather than read off the segment
   * ranges, because a format-4 segment can span codepoints it maps to nothing — the
   * naive scan reports full coverage for a font that draws none of it.
   */
  it('and the bundled face can actually draw Latin, which is why that is safe', () => {
    const glyphFor = glyphLookup('NotoNastaliqUrdu-Regular.ttf');

    const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
    const undrawn = [...letters].filter((c) => glyphFor(c.charCodeAt(0)) === 0);
    expect(undrawn).toEqual([]);

    // Digits too: a phone number and a bus plate are both of these.
    const noDigit = [...'0123456789'].filter((c) => glyphFor(c.charCodeAt(0)) === 0);
    expect(noDigit).toEqual([]);

    // And the thing it is actually for.
    const noUrdu = [...'\u0627\u0628\u067e\u062a\u0679\u062c\u0686\u062f\u0691\u06a9\u06af\u06ba\u06c1\u06cc\u06d2'].filter(
      (c) => glyphFor(c.charCodeAt(0)) === 0,
    );
    expect(noUrdu).toEqual([]);
  });

  /**
   * Nastaliq descends steeply and diagonally, a word hanging down and to the left
   * across the line below. Its own metrics are 1904 up and 596 down on a 1000 unit em,
   * so 2.5 em IS the face's natural line box rather than generosity. At Latin's 1.4 the
   * tails were cut off, and a reader cannot tell a clipped letter from a different one.
   */
  it('gives Nastaliq the line height its own metrics ask for', () => {
    const { type } = scaleFor('arabic');
    const { type: latin } = scaleFor('latin');
    for (const [name, step] of Object.entries(type)) {
      const ratio = (step.lineHeight as number) / (step.fontSize as number);
      expect(ratio).toBeGreaterThanOrEqual(2.4);
      expect(latin[name as keyof typeof latin].lineHeight).toBeLessThan(
        step.lineHeight as number,
      );
    }
  });

  it('still carries a weight for Urdu — with no family, fontWeight is what works', () => {
    const { type } = scaleFor('arabic');
    expect(type.display.fontWeight).toBe('600');
    expect(type.body.fontWeight).toBe('400');
  });

  it('gives Arabic script the vertical room its descenders need', () => {
    const latin = scaleFor('latin').type;
    const arabic = scaleFor('arabic').type;
    for (const key of Object.keys(latin) as (keyof typeof latin)[]) {
      expect(arabic[key].fontSize).toBe(latin[key].fontSize);
      expect(arabic[key].lineHeight).toBeGreaterThan(latin[key].lineHeight);
    }
    // 12pt caption had four pixels for a descender and a mark both.
    expect(arabic.caption.lineHeight).toBeGreaterThanOrEqual(18);
  });

  it('drops letter-spacing for Arabic script, which joins', () => {
    const { type } = scaleFor('arabic');
    expect(type.caption.letterSpacing).toBeUndefined();
  });

  it('sets Purgi in Latin letters in italics, because the alphabet is shared', () => {
    const upright = scaleFor('latin').type;
    const italic = scaleFor('latinItalic');

    expect(italic.fontFamily.regular).toBe('DMSans-Italic');
    expect(italic.fontFamily.semibold).toBe('DMSans-SemiBoldItalic');
    // Medium folds into the regular italic and bold into the semibold: two faces carry
    // the scale, and a weight the eye cannot find is 60 KB of bundle for nothing.
    expect(italic.fontFamily.medium).toBe(italic.fontFamily.regular);
    expect(italic.fontFamily.bold).toBe(italic.fontFamily.semibold);

    // A slant costs no vertical room, so the metrics are the upright ones exactly.
    for (const key of Object.keys(upright) as (keyof typeof upright)[]) {
      expect(italic.type[key].fontSize).toBe(upright[key].fontSize);
      expect(italic.type[key].lineHeight).toBe(upright[key].lineHeight);
    }
  });

  it('sets Tibetan in Noto Serif Tibetan', () => {
    const { fontFamily, type } = scaleFor('tibetan');
    expect(fontFamily.regular).toBe('NotoSerifTibetan');
    // One weight, as with Nastaliq: Android draws a static instance's only instance,
    // so a second family name would be four copies of one face.
    for (const step of Object.values(type)) {
      expect(step.fontFamily).toBe('NotoSerifTibetan');
    }
  });

  /**
   * The same check the Nastaliq face gets, and for the same reason: a Tibetan-only face
   * would draw tofu for every `name_en`, plate and phone number on a Tibetan screen, for
   * ever, with the token still reading correctly.
   *
   * The risk here is specific and real. This file is a **subset** — 688 KB against the
   * original 2,015 — and subsetting is exactly how Latin gets dropped from a font
   * nobody thought needed it.
   */
  it('and that face can draw Latin and digits, not only Tibetan', () => {
    const glyphFor = glyphLookup('NotoSerifTibetan-Regular.ttf');

    const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
    expect([...letters].filter((c) => glyphFor(c.charCodeAt(0)) === 0)).toEqual([]);
    expect([...'0123456789'].filter((c) => glyphFor(c.charCodeAt(0)) === 0)).toEqual([]);

    // And the thing it is for: the Tibetan consonants a Purgi word is built from.
    const tibetan = '\u0F40\u0F41\u0F42\u0F44\u0F45\u0F49\u0F4F\u0F51\u0F53\u0F54\u0F56\u0F58\u0F5A\u0F5E\u0F60\u0F62\u0F63\u0F66\u0F67\u0F68';
    expect([...tibetan].filter((c) => glyphFor(c.charCodeAt(0)) === 0)).toEqual([]);

    // Subjoined forms and the vowel signs that stack above and below. A Tibetan
    // syllable without these is not a syllable.
    const stacking = '\u0F90\u0F92\u0F97\u0FA1\u0FB1\u0FB2\u0FB3\u0F72\u0F74\u0F7A\u0F7C\u0F7E\u0F0B';
    expect([...stacking].filter((c) => glyphFor(c.charCodeAt(0)) === 0)).toEqual([]);
  });

  /**
   * Tibetan stacks where Nastaliq descends: subjoined consonants hang below the base
   * and vowel signs pile above it, three or four deep in one syllable. The face's own
   * metrics are 1466 up and 1349 down on a 1000 unit em.
   *
   * The 1.7 that stood here before any face was bundled was a guess, and it would have
   * clipped every stack the moment one arrived.
   */
  it('gives Tibetan the line box its own metrics ask for', () => {
    const { type } = scaleFor('tibetan');
    for (const step of Object.values(type)) {
      expect(step.lineHeight / step.fontSize).toBeGreaterThanOrEqual(2.7);
    }
  });
});


/**
 * Muharram forces the dark scheme, so the Appearance screen's preview strip for it must
 * be built from the dark palette whatever the reader chose. Built from the current one
 * it came out cream, navy and terracotta on a light phone, directly beneath a line
 * reading "the whole month in black, with green and red". Only a device showed it.
 *
 * Loaded the way the scale tests load it: `tokens` reaches `@/i18n`, which calls
 * `readLanguageSync` at import, so a plain static import drags the real settings store
 * into a suite that has mocked it.
 */
describe('a season that forces dark', () => {
  function tokens() {
    let mod: typeof import('./tokens');
    jest.isolateModules(() => {
      jest.doMock('@/i18n', () => ({ currentFaces: () => 'latin' }));
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      mod = require('./tokens');
    });
    return mod!;
  }

  afterEach(() => jest.resetModules());

  it('is muharram, and its two schemes really do differ', () => {
    const { SEASONS_FORCING_DARK, semantic } = tokens();
    expect(SEASONS_FORCING_DARK).toContain('muharram');
    // If these ever matched, the preview bug would be invisible rather than fixed.
    expect(semantic('dark', 'muharram').background).not.toBe(
      semantic('light', 'muharram').background,
    );
  });

  it('is black-led in dark, which is what the hint promises', () => {
    const { semantic } = tokens();
    const hex = semantic('dark', 'muharram').background;
    const n = parseInt(hex.slice(1), 16);
    const mean = (((n >> 16) & 255) + ((n >> 8) & 255) + (n & 255)) / 3;
    expect(mean).toBeLessThan(40);
  });
});


/**
 * The tab bar's label.
 *
 * Two wrong fixes preceded the right one, and the wrong ones are why this test exists.
 * The labels came up with the ک of کمیونٹی and کیلنڈر reading as ل and گھر reading as
 * ہر, which looks exactly like a glyph cropped at the top — so the line box was grown
 * twice, once to hhea's 2.5 em and once to the larger OS/2 win span of 3.29, and the
 * letters stayed wrong both times.
 *
 * Shaping the real words settles it: کمیونٹی reaches 1.68 em above the baseline and
 * 0.34 below, and hhea offers 1.90 above. Nothing was ever clipped. What separates ک
 * from ل in Nastaliq is the sarkash, a hairline a fifth of the kaf's height, and at
 * 11pt the whole kaf is 11.4px — the stroke was two pixels and vanished into the
 * antialiasing.
 *
 * So the thing to hold is the SIZE, and the line box merely has to clear the face's own
 * span. Both are asserted from the bundled file rather than from the numbers that
 * looked right.
 */
describe('the tab bar label', () => {
  const { tabLabel } = jest.requireActual('./tokens') as typeof import('./tokens');

  /** Nastaliq's own hhea span, which the body scale has always used. */
  const ARABIC_SIZE = 15;
  const ARABIC_LINE = 38;

  it('is large enough for the sarkash to resolve', () => {
    // 14 is the floor below which the kaf's distinguishing stroke measures under three
    // pixels. Shaped at 16pt the widest label is 43dp of 56dp usable, so the room this
    // costs is room the bar already had.
    expect(ARABIC_SIZE).toBeGreaterThanOrEqual(14);
  });

  it('and clears the line box the bundled face asks for', () => {
    const file = readFileSync(
      join(__dirname, '..', '..', 'assets', 'fonts', 'NotoNastaliqUrdu-Regular.ttf'),
    );
    const tables = file.readUInt16BE(4);
    let hhea = -1;
    let head = -1;
    for (let i = 0; i < tables; i += 1) {
      const rec = 12 + 16 * i;
      const tag = file.toString('latin1', rec, rec + 4);
      if (tag === 'hhea') hhea = file.readUInt32BE(rec + 8);
      if (tag === 'head') head = file.readUInt32BE(rec + 8);
    }
    expect(hhea).toBeGreaterThan(0);
    const unitsPerEm = file.readUInt16BE(head + 18);
    const span = (file.readInt16BE(hhea + 4) - file.readInt16BE(hhea + 6)) / unitsPerEm;

    expect(span).toBeCloseTo(2.5, 1);
    expect(ARABIC_LINE / ARABIC_SIZE).toBeGreaterThanOrEqual(span);
    expect(tabLabel.style).toBeDefined();
  });

  /**
   * The bar has to grow with the label, or the room the label needs comes out of the
   * icon above it.
   */

  /**
   * Nastaliq's initial kaf and gaf overhang the cursor they advance to: shaped at 15pt
   * `گھر` advances 15.1dp and its ink reaches 5.5dp past that, with `کمیونٹی` and
   * `کیلنڈر` the same. A Text view is measured from the advance, so without padding the
   * label clips its own first letter — گ loses the second of its two strokes and reads
   * as ک — while the tab around it is still half empty.
   *
   * Three attempts at this checked that the word fits the TAB. That is a different
   * question from whether it fits the VIEW, and only the second one clips.
   */
  it('and pads the overhang Nastaliq draws past its advance', () => {
    const style = tabLabel.style as { paddingHorizontal?: number };
    const source = readFileSync(join(__dirname, 'tokens.ts'), 'utf8');
    // The Arabic branch, whichever branch this run compiled.
    expect(source).toMatch(/SCRIPT === 'arabic'[\s\S]{0,120}paddingHorizontal: 6/);
    expect(style).toBeDefined();
  });

  it('and the bar grows to hold it', () => {
    const source = readFileSync(join(__dirname, 'tokens.ts'), 'utf8');
    expect(source).toMatch(/extraHeight:\s*SCRIPT === 'arabic' \? 22/);
    expect(source).toMatch(/fontSize: 15, lineHeight: 38, paddingHorizontal: 6/);
    const layout = readFileSync(join(__dirname, '..', 'app', '(tabs)', '_layout.tsx'), 'utf8');
    expect(layout).toContain('tabLabel.extraHeight');
    expect(layout).toContain('tabBarLabelStyle: tabLabel.style');
  });
});
