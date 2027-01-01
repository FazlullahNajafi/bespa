import type { TextStyle } from 'react-native';

import { currentFaces } from '@/i18n';

/**
 * Design tokens — spec 08, with the palette taken from the Bespa Claude Design project
 * (`design/bespa_design/design-system.jsx`).
 *
 * Light is the design's **Suru Dawn** (warm parchment, twilight indigo, apricot); dark is
 * its **Twilight**. The design's other two light themes (Drass Snow, Stone Village) are
 * not shipped — they existed for the Tweaks panel, which was a design tool rather than a
 * product feature.
 *
 * Named for the place, so the palette stays honest: the Suru valley at dawn, parchment,
 * ink, apricot bloom, terracotta, glacier teal.
 *
 * Rules encoded here rather than left to each screen:
 *   - Contrast is non-negotiable (>=4.5:1 body, >=3:1 large/icons) in BOTH themes.
 *     Screens get read outdoors at 3,000 m in snow glare.
 *   - Colour is never the sole signal. Seat/issue/notice states pair a hue with a glyph;
 *     see `seatState` below, which carries both.
 *   - 4pt spacing scale, 12pt card radius, 16pt gutters, one elevation level.
 *
 * DEVIATIONS FROM THE DESIGN, all of them contrast failures measured against white
 * (light) or the Twilight surface (dark). Each is the smallest darkening along the same
 * hue that clears the floor, so the design's colour character survives:
 *   - light `accent`  #e8915a -> #ce8150 — was 2.43:1 as an icon/large colour, needs 3.0
 *   - light `success` #5a8a6b -> #548064 — was 3.98:1 as text, needs 4.5
 *   - light `info`    #5d8a99 -> #547c8a — was 3.78:1 as text, needs 4.5
 *   - `onPrimary` added. The design paints button labels white in every theme, but dark
 *     `primary` is a LIGHT indigo (#7e9bd9): white on it is 2.77:1, unreadable. Dark
 *     therefore labels its primary buttons with near-black (6.63:1).
 *   - `onDanger` added, for the same reason: dark `danger` is a light terracotta
 *     (#D76A51) and white on it is 3.46:1. Dark labels its danger buttons near-black.
 *   - `warning` added. The design has no warning hue, but spec 08 needs one for the
 *     held-seat state and `PendingChip`. Light and dark need different values: a single
 *     amber cannot clear 4.5:1 on both parchment and near-black.
 *
 * `inkFaint` fails 4.5:1 in every one of the design's themes (2.55–3.41). Rather than
 * change it, it is exposed as `textFaint` and reserved for decorative and disabled text
 * only — never for anything a user has to read. Disabled controls are exempt from the
 * contrast requirement; genuinely faint body text is not, and must use `textSecondary`.
 */

export const palette = {
  light: {
    // Suru Dawn
    bg: '#F6EFE4', // warm parchment
    surface: '#FFFFFF',
    surfaceAlt: '#FBF6EC',
    ink: '#1A2238', // deep ink-blue
    inkSoft: '#5B6580',
    inkFaint: '#9AA2B8',
    border: '#E7DCC7',
    borderSoft: '#EFE7D5',
    primary: '#2B3A6B', // twilight indigo
    primaryPressed: '#25315B',
    primarySoft: '#DFE3EE',
    onPrimary: '#FFFFFF',
    accent: '#CE8150', // apricot, darkened to clear 3:1
    accentSoft: '#FCE7D6',
    success: '#548064',
    warning: '#9A6300',
    danger: '#B9543D', // terracotta
    onDanger: '#FFFFFF',
    info: '#547C8A', // glacier teal
  },
  dark: {
    // Twilight
    bg: '#0F1421',
    surface: '#1A2238',
    surfaceAlt: '#222B45',
    ink: '#EEF0F6',
    inkSoft: '#A3ACC4',
    inkFaint: '#6A7494',
    border: '#2C3654',
    borderSoft: '#252D48',
    primary: '#7E9BD9',
    primaryPressed: '#6B84B8',
    primarySoft: '#27324E',
    onPrimary: '#0F1421', // near-black: white on this primary is 2.77:1
    accent: '#E8915A',
    accentSoft: '#3A2A1F',
    success: '#7AB28C',
    warning: '#D99C1C',
    danger: '#D76A51',
    onDanger: '#0F1421', // white on this danger is 3.46:1
    info: '#7EB0C4',
  },
} as const;

/**
 * Seasons and observances, as overrides on the palette above rather than palettes of
 * their own. A season shifts a handful of tokens; everything it does not name is the
 * base. That is deliberate: `check-contrast.py` has to clear every season in both
 * schemes, and a season that redefined twenty tokens would be twenty new ways to fall
 * under the floor without anyone noticing.
 *
 * Hue moves, lightness does not. Spec 08.6's floors exist because these screens are read
 * outdoors at 3,000 m in snow glare, so a "snow vibe" that pales the background is the
 * one thing a winter theme must not do.
 *
 * `danger` is never overridden. Red means danger, and Muharram's red is an accent; two
 * reds that mean different things is worse than one that means less.
 */
export const SEASONS = ['base', 'winter', 'bloom', 'summer', 'muharram', 'eid'] as const;
export type Season = (typeof SEASONS)[number];

/**
 * Muharram is mourning, and it reads black. It takes the dark scheme whatever the user
 * chose, which is the one place a season overrules the Appearance setting — the escape
 * is to turn the observance off, not to force it light.
 */
export const SEASONS_FORCING_DARK: readonly Season[] = ['muharram'];

export const seasonOverrides = {
  base: { light: {}, dark: {} },

  // Deep winter. The warm parchment goes cold and the apricot accent gives way to the
  // glacier teal that is already in the palette as `info`.
  winter: {
    light: {
      bg: '#EDF1F6',
      surfaceAlt: '#F5F8FC',
      border: '#D5DDE8',
      borderSoft: '#E3EAF2',
      accent: '#2F6F80',
      accentSoft: '#DBEAEF',
      primarySoft: '#DCE2EE',
    },
    dark: {
      bg: '#0B1220',
      surface: '#151E33',
      surfaceAlt: '#1D2740',
      border: '#2A3553',
      borderSoft: '#222C47',
      accent: '#79B6C7',
      accentSoft: '#1B2E36',
    },
  },

  // Apricot blossom. Kargil's orchards flower before anything else is green, so this is
  // blossom pink over leaf green — the fruit itself belongs to summer.
  bloom: {
    light: {
      bg: '#FBF1EE',
      surfaceAlt: '#FDF6F3',
      border: '#EFDCD6',
      borderSoft: '#F5E7E2',
      primary: '#3C6B4C',
      primaryPressed: '#325B40',
      primarySoft: '#DDE8DF',
      accent: '#BE4E62',
      accentSoft: '#FBE0E5',
    },
    dark: {
      bg: '#121017',
      surface: '#1D1A24',
      surfaceAlt: '#262232',
      border: '#352F42',
      borderSoft: '#2B2636',
      primary: '#86C09A',
      primaryPressed: '#6FA382',
      primarySoft: '#1E2A22',
      onPrimary: '#121017',
      accent: '#E58FA0',
      accentSoft: '#3A2229',
    },
  },

  // The short green season, and ripe apricots.
  summer: {
    light: {
      bg: '#F2F6EB',
      surfaceAlt: '#F8FBF2',
      border: '#DCE5CD',
      borderSoft: '#E8EFDC',
      primary: '#2F5D43',
      primaryPressed: '#274E38',
      primarySoft: '#DCE8DF',
      accent: '#A2621C',
      accentSoft: '#FBE8D2',
    },
    dark: {
      bg: '#0C1410',
      surface: '#16201A',
      surfaceAlt: '#1F2B23',
      border: '#2B3A30',
      borderSoft: '#233027',
      primary: '#7CBF95',
      primaryPressed: '#68A37D',
      primarySoft: '#1C2C22',
      onPrimary: '#0C1410',
      accent: '#E09A4E',
      accentSoft: '#33261A',
    },
  },

  // The month of Muharram. Black carries it; green is the Ahl al-Bayt and red is
  // Karbala, and both stay as accents rather than filling the screen. Nothing animates.
  muharram: {
    light: {},
    dark: {
      bg: '#09090B',
      surface: '#131316',
      surfaceAlt: '#1A1A1E',
      ink: '#ECECEF',
      inkSoft: '#A8A8B0',
      inkFaint: '#6E6E78',
      border: '#28282E',
      borderSoft: '#1F1F24',
      primary: '#5F9470',
      primaryPressed: '#55876A',
      primarySoft: '#16211A',
      onPrimary: '#09090B',
      accent: '#B4473C',
      accentSoft: '#2A1715',
    },
  },

  // Eid al-Fitr and Eid al-Adha. Fresh green and gold.
  eid: {
    light: {
      bg: '#F0F7F1',
      surfaceAlt: '#F7FBF8',
      border: '#D3E5D8',
      borderSoft: '#E2EFE5',
      primary: '#2A6B47',
      primaryPressed: '#235A3B',
      primarySoft: '#D8E9DE',
      accent: '#8A6610',
      accentSoft: '#F7EBCB',
    },
    dark: {
      bg: '#0A1410',
      surface: '#14201A',
      surfaceAlt: '#1D2B24',
      border: '#2A3A31',
      borderSoft: '#223028',
      primary: '#6FC28F',
      primaryPressed: '#5CA577',
      primarySoft: '#172A1F',
      onPrimary: '#0A1410',
      accent: '#DCB44E',
      accentSoft: '#33290F',
    },
  },
} as const;

export type Scheme = keyof typeof palette;
export type ColorToken = keyof (typeof palette)['light'];

/** Semantic aliases. Screens use these; only the design system touches raw tokens. */
export const semantic = (scheme: Scheme, season: Season = 'base') => {
  const c = { ...palette[scheme], ...seasonOverrides[season][scheme] };
  return {
    primary: c.primary,
    primaryPressed: c.primaryPressed,
    /** Label colour for a filled primary button. Never hard-code white. */
    onPrimary: c.onPrimary,
    /** Tinted surface for informational banners and selected rows. */
    infoSurface: c.primarySoft,
    surface: c.surface,
    /** A second surface for rows nested on `surface` — spec 08 forbids nested cards. */
    surfaceAlt: c.surfaceAlt,
    background: c.bg,
    text: c.ink,
    textSecondary: c.inkSoft,
    /** Decorative and disabled text ONLY — below 4.5:1 by design. */
    textFaint: c.inkFaint,
    border: c.border,
    borderSoft: c.borderSoft,
    accent: c.accent,
    accentSoft: c.accentSoft,
    success: c.success,
    warning: c.warning,
    danger: c.danger,
    /** Label colour for a filled danger button. Never hard-code white. */
    onDanger: c.onDanger,
    info: c.info,
  } as const;
};

/**
 * The two extremes text can take when it sits ON a filled colour — an avatar tint, a
 * badge, a filled button.
 */
const PAPER = '#FFFFFF';
const INK = '#0F1421';

function relativeLuminance(hex: string) {
  const v = hex.replace('#', '');
  const channel = (pair: string) => {
    const c = parseInt(pair, 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return (
    0.2126 * channel(v.slice(0, 2)) +
    0.7152 * channel(v.slice(2, 4)) +
    0.0722 * channel(v.slice(4, 6))
  );
}

function contrast(a: string, b: string) {
  const [x, y] = [relativeLuminance(a), relativeLuminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/**
 * Picks whichever of ink or paper reads better on `background`.
 *
 * Needed because the right answer is not a property of the theme but of the individual
 * colour: in light, white initials clear 4.5:1 on `primary` (10.94) but not on `accent`
 * (3.05, where ink gives 6.02). A per-theme rule gets that case wrong. Across the five
 * avatar tints in both themes the worst case this produces is 4.52:1.
 *
 * `onPrimary`/`onDanger` in the palette are the same idea pinned to specific tokens; use
 * those where they exist, and this where the colour is chosen at runtime.
 */
export function readableOn(background: string) {
  return contrast(PAPER, background) >= contrast(INK, background) ? PAPER : INK;
}

/** 4pt scale. */
export const space = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const radius = {
  card: 12,
  sheet: 20,
  pill: 999,
} as const;

export const layout = {
  gutter: 16,
  /** Minimum touch target (spec 08.6). Emergency call buttons use `tapEmergency`. */
  tap: 44,
  tapEmergency: 56,
} as const;

/**
 * DM Sans, the design's UI face, bundled from `assets/fonts` (OFL — licence kept beside
 * the files) and registered by `useFonts` in the root layout.
 *
 * One family per weight, deliberately. React Native does not synthesise weight for a
 * custom font: asking for `fontWeight: '600'` on a family that only ships Regular gets
 * you Regular on Android and a smeared fake-bold on some web engines. Naming the real
 * face is the only reliable way, so the type scale below pairs each step with its file.
 */
const FACES = {
  latin: {
    regular: 'DMSans-Regular',
    medium: 'DMSans-Medium',
    semibold: 'DMSans-SemiBold',
    bold: 'DMSans-Bold',
  },
  /**
   * **Urdu is set in Nastaliq, which it had to go without until now.**
   *
   * Noto Nastaliq Urdu was bundled for this once and removed again, because the release
   * of the day carried Arabic and digits and **not one Latin letter** — 0 of 52 against
   * its cmap. Naming it then would have drawn tofu for every Latin character on an Urdu
   * screen, and permanently: a village's `name_en`, a registration plate, a phone
   * number and the word "Bespa" are Latin on an Urdu screen for ever, quite apart from
   * the strings still falling back to English. So Urdu named no family, Android
   * resolved each glyph through its own chain, and Urdu was read in the system Naskh.
   *
   * **That is no longer true of the font.** Version 3.009 carries all 52 Latin letters
   * and all ten digits as real outlines — checked by resolving the glyph ids and their
   * bounding boxes, not by reading a coverage table, because this is the claim the
   * whole decision rested on and a cmap range can span codepoints it maps to nothing.
   * One face draws both scripts correctly, so the fallback chain is not needed and
   * Nastaliq can simply be named.
   *
   * One weight, not four. The file is the variable font: instancing static weights from
   * it came out LARGER (1,009 KB each against 674), because the size is thousands of
   * contextual ligature glyphs that neither instancing nor subsetting can drop while
   * the Arabic range stays. Android draws its default instance, so `fontWeight` does
   * nothing here — which is ordinary for Nastaliq, a calligraphic style rarely set in
   * more than one weight, and the scale still separates a heading from body text by
   * size.
   */
  arabic: {
    regular: 'NotoNastaliqUrdu',
    medium: 'NotoNastaliqUrdu',
    semibold: 'NotoNastaliqUrdu',
    bold: 'NotoNastaliqUrdu',
  },
  /**
   * Purgi in Latin letters, in italics — the same alphabet as English, so without the
   * slant there is nothing on the screen that says which of the two you are reading.
   * See `currentFaces`. Two faces, not four: medium folds into the regular italic and
   * bold into the semibold one, because a weight the eye cannot find is 60 KB wasted.
   */
  latinItalic: {
    regular: 'DMSans-Italic',
    medium: 'DMSans-Italic',
    semibold: 'DMSans-SemiBoldItalic',
    bold: 'DMSans-SemiBoldItalic',
  },
  /**
   * Tibetan has no face bundled yet, so Purgi in Tibetan script deliberately falls back
   * to DM Sans — which renders Latin correctly and draws tofu for Tibetan. Naming a
   * family that `useFonts` never registered would be worse: the text disappears instead
   * of looking wrong, and a missing font is much harder to recognise than a wrong one.
   */
  /**
   * Noto Serif Tibetan, one weight for all four — a static instance of the variable
   * face at 400, because Android draws the default instance and `fontWeight` does
   * nothing for a single-weight family. The scale separates headings by size.
   *
   * The variable file is 2,015 KB and a static 400 is 729, subsetting to **688**. That
   * is the opposite of what Nastaliq did, where instancing came out *larger*: Nastaliq's
   * bulk is thousands of contextual ligatures that every instance keeps, while Tibetan's
   * is 2,226 glyphs carrying real deltas across 100–900 that an instance can discard.
   * Measure per face; neither result generalises.
   *
   * It draws all 52 Latin letters and all ten digits as real outlines, which is what
   * makes it safe to name — a Tibetan-only face would have drawn tofu for every
   * `name_en`, plate and phone number, the exact trap that kept Urdu unset for months.
   * `tokens.test.ts` re-checks that against the bundled file on every run.
   */
  tibetan: {
    regular: 'NotoSerifTibetan',
    medium: 'NotoSerifTibetan',
    semibold: 'NotoSerifTibetan',
    bold: 'NotoSerifTibetan',
  },
} as const;

/**
 * Resolved once, at import, from the language i18next settled on. Changing to a language
 * with a different face set needs a relaunch — `applyLanguage` asks for one — which is
 * what makes reading it once safe.
 */
const SCRIPT = currentFaces();

export const fontFamily = FACES[SCRIPT];

/**
 * Type scale (spec 08.2). Urdu renders in Noto Nastaliq with extra vertical room —
 * Nastaliq needs it, and clipping descenders makes the script unreadable rather than
 * merely tight.
 *
 * The design sets headings in Instrument Serif; we deliberately do not. Pairing a Latin
 * serif with Nastaliq headings reads as two unrelated voices, and the app is bilingual in
 * every screen. Headings stay in the UI sans at a heavier weight.
 *
 * `fontWeight` is kept alongside `fontFamily` for react-native-web, which uses it to pick
 * a face and to fall back sanely before the font has loaded.
 */
type Step = {
  fontSize: number;
  lineHeight: number;
  fontWeight: TextStyle['fontWeight'];
  fontFamily?: string;
  letterSpacing?: number;
};

/**
 * Vertical room, as a multiple of the font size, for scripts that need more than the
 * design's Latin metrics. `null` keeps the designed value.
 *
 * Arabic script hangs below the baseline and stacks marks above it, and the Latin line
 * heights here are tight — `caption` at 12/16 leaves four pixels for both. Clipping a
 * descender does not make Urdu look cramped, it makes it unreadable, and the reader
 * cannot tell a clipped letter from a different one.
 */
const LINE_HEIGHT: Record<typeof SCRIPT, number | null> = {
  latin: null,
  // Italics are the same metrics as upright: the slant costs no vertical room.
  latinItalic: null,
  // 2.5, which looks extravagant beside Latin's 1.4 and is simply what the face asks
  // for: its own metrics are 1904 up and 596 down on a 1000 unit em, so a line box of
  // 2.5 em is the font's natural one. Nastaliq descends steeply and diagonally — a
  // word hangs down and to the left across the line below it — and at 1.6 the tails
  // were clipped. A reader cannot tell a clipped letter from a different one.
  arabic: 2.5,
  /**
   * 2.8, from the face's own metrics (1466 up, 1349 down on a 1000 unit em) and not
   * from generosity. Tibetan stacks: a syllable hangs subjoined consonants below the
   * base and piles vowel signs above it, so a single line can be three or four letters
   * deep. The 1.7 that stood here was a guess made before any face was bundled, and it
   * would have clipped the stacks the moment one was.
   */
  tibetan: 2.8,
};

/**
 * Letter-spacing is a Latin idea. Arabic script joins, and adding space between letters
 * breaks the joins — the word comes apart into unconnected shapes, which is a spelling
 * error as far as a reader is concerned. Tibetan stacks rather than joins and is
 * likewise not helped by it.
 */
function forScript(step: Step): Step {
  const multiple = LINE_HEIGHT[SCRIPT];
  if (multiple === null) return step;

  const { letterSpacing: _dropped, ...rest } = step;
  return { ...rest, lineHeight: Math.round(step.fontSize * multiple) };
}

/**
 * The tab bar's label, and what the bar has to grow by to hold it.
 *
 * Seen on the device in Urdu: the ک of کمیونٹی and کیلنڈر was cut off at the top and
 * the ن of نَنگ at the bottom. Nastaliq is not a tall face by accident — its own
 * metrics ask for a line box of 2.5 em (1904 up, 596 down on a 1000 unit em) — and a
 * tab bar built for Latin gives it the ~1.2 em that DM Sans needs. The letter does not
 * fail to fit; it is drawn and then clipped by the bar above and below it.
 *
 * That is worse than it sounds. A clipped ک and a گ differ only in the stroke that was
 * cut away, so the label does not read as damaged — it reads as a different word.
 *
 * Two things are needed together. A line box the script actually asks for, and a bar
 * tall enough to contain it: setting the first alone just moves the clipping outwards,
 * because the bar is `tap + 12 + inset` and that was already full with an icon and a
 * Latin label.
 *
 * The size is named only where it has to be. React Navigation's own default is a touch
 * under 12pt, and naming 12 outright once truncated "Transport" to "Transpo…" — five
 * labels across a phone have no room to spare in Latin.
 *
 * **Nastaliq has room, and needed size rather than space.** This was got wrong twice on
 * the way here. The labels came up with the ک of کمیونٹی and کیلنڈر reading as ل, and
 * گھر reading as ہر, which looks exactly like a glyph cut off at the top — so the first
 * two attempts grew the line box, once to the hhea span and once to the larger OS/2 win
 * span, and the letters stayed wrong.
 *
 * Shaping the actual words says why. `کمیونٹی` is twelve glyphs whose ink reaches 1.68
 * em above the baseline and 0.34 below — 2.02 em in total, comfortably inside hhea's
 * 1.90 em of ascent. Nothing was ever being clipped. What distinguishes ک from ل in
 * Nastaliq is the sarkash, a hairline diagonal maybe a fifth of the kaf's height, and
 * the kaf at 11pt is 11.4px tall. The stroke was about two pixels and disappeared into
 * the antialiasing. It was not missing. It was unresolvable.
 *
 * So the fix is 15pt, and the room was there all along: shaped at 16pt the widest of
 * the five labels (پروفائل) is 43dp against 56dp of usable tab width, because Nastaliq
 * is far more compact horizontally than Latin. 11 was timid rather than careful.
 *
 * The line box is hhea's 2.5 em over that size, which is the figure `LINE_HEIGHT.arabic`
 * has always used for body text and which these words fit inside with 0.5 em to spare.
 *
 * **And then the fourth attempt: naming no line height at all.** Growing the box did
 * nothing, and neither did 6dp of horizontal padding for the overhang — the rendered
 * pixels came back byte-identical. What the device showed was the kaf drawn without
 * its long rising stroke, with clear tab-bar background above and to the right of it,
 * so nothing outside the label was doing the cutting.
 *
 * Setting a line height is itself the cut. React Native wraps the text in a span that
 * forces the line into the height asked for, and when the font's own top-to-bottom
 * span is larger it clamps the drawable area above the baseline to make room. Nastaliq
 * spans 3.28 em between those metrics — far beyond any line height chosen here — so
 * every value tried, 28, 37 and 38, clamped the top away, and the kaf reaches 1.68 em
 * up. The same word at 28pt in a heading, with no line height named, draws the stroke
 * in full on the same device and the same font, which is what gives this away.
 *
 * So the Arabic branch names a size and nothing else, and the bar is given 30dp for
 * the taller line the font asks for. The figure that matters is no longer a line
 * height to get right; it is the absence of one.
 */
export const tabLabel = {
  style:
    SCRIPT === 'arabic'
      ? { fontFamily: fontFamily.medium, fontSize: 15 }
      : SCRIPT === 'tibetan'
        ? { fontFamily: fontFamily.medium, fontSize: 13 }
        : { fontFamily: fontFamily.medium },
  /** Added to the bar's height, over and above the bottom inset. */
  extraHeight: SCRIPT === 'arabic' ? 30 : SCRIPT === 'tibetan' ? 26 : 0,
} as const;

export const type = {
  display: forScript({ fontSize: 28, lineHeight: 34, fontWeight: '600', fontFamily: fontFamily.semibold }),
  h1: forScript({ fontSize: 22, lineHeight: 28, fontWeight: '600', fontFamily: fontFamily.semibold }),
  h2: forScript({ fontSize: 18, lineHeight: 24, fontWeight: '600', fontFamily: fontFamily.semibold }),
  body: forScript({ fontSize: 16, lineHeight: 24, fontWeight: '400', fontFamily: fontFamily.regular }),
  bodySmall: forScript({ fontSize: 14, lineHeight: 20, fontWeight: '400', fontFamily: fontFamily.regular }),
  caption: forScript({
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '500',
    letterSpacing: 0.2,
    fontFamily: fontFamily.medium,
  }),
} as const;

/**
 * Seat states carry a glyph as well as a hue — for colour-blind users and for the many
 * cheap, washed-out screens in the field (spec 04.2, 08.1).
 */
export const seatState = {
  free: { token: 'success', glyph: 'circle-outline', labelKey: 'rides.seatState.free' },
  beingTaken: { token: 'warning', glyph: 'clock', labelKey: 'rides.seatState.beingTaken' },
  taken: { token: 'danger', glyph: 'lock', labelKey: 'rides.seatState.taken' },
  yours: { token: 'primary', glyph: 'check', labelKey: 'rides.seatState.yours' },
} as const satisfies Record<string, { token: ColorToken; glyph: string; labelKey: string }>;

export const motion = {
  seatSelect: 120,
  bookingConfirmed: 600,
  seatLost: 200,
} as const;
