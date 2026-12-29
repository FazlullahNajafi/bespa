import 'intl-pluralrules';
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { getLocales } from 'expo-localization';

import { readLanguageSync } from '@/lib/settings-store';
import { I18nManager } from 'react-native';

import en from './en.json';
import ur from './ur.json';
import bftLatn from './bft-Latn.json';
import bftArab from './bft-Arab.json';
import bftTibt from './bft-Tibt.json';

/**
 * Five locales, and Purgi is three of them.
 *
 * Spec 09.4 #6 asked whether Purgi should be written in Latin transliteration or
 * Perso-Arabic. Answered 2026-11-23 by the one person here who speaks it: **all three**,
 * Tibetan script included — which the question never offered. Purgi is read in three
 * scripts in Kargil depending on who is reading, and picking one would be picking a
 * readership.
 *
 * So they are script subtags of one language rather than three languages, which is what
 * BCP 47 subtags are for: `bft-Latn`, `bft-Arab`, `bft-Tibt` are the same words, written
 * three ways. The CSV the translator fills has them as adjacent columns for exactly that
 * reason — one sentence, transliterated across, rather than three translation efforts.
 *
 * The Tibetan one is deliberately **not** literary Bhoti. The brief from the translator:
 * the feel of the script as a local reads it, not a classical register nobody in the
 * valley would follow.
 */
export const SUPPORTED = ['en', 'ur', 'bft-Latn', 'bft-Arab', 'bft-Tibt'] as const;
export type Language = (typeof SUPPORTED)[number];

/** Languages whose script runs right to left. Perso-Arabic Purgi is, Tibetan is not. */
const RTL: Language[] = ['ur', 'bft-Arab'];

/**
 * Which font each locale needs. Only Latin is bundled today — DM Sans carries no Arabic
 * and no Tibetan glyphs, and React Native does not fall back to a system face when a
 * `fontFamily` it was given has no glyph: it draws tofu. So a bundle may be filled in
 * before its font exists, and will render as empty boxes until the font lands.
 */
export const SCRIPT_OF: Record<Language, 'latin' | 'arabic' | 'tibetan'> = {
  en: 'latin',
  ur: 'arabic',
  'bft-Latn': 'latin',
  'bft-Arab': 'arabic',
  'bft-Tibt': 'tibetan',
};

/**
 * Names for the picker. English labels until the translator supplies the endonyms —
 * writing a language's own name for it in a script you cannot read is how you ship an
 * insult, so these stay in English rather than being guessed.
 */
export const LANGUAGE_NAMES: Record<Language, string> = {
  en: 'English',
  ur: 'Urdu',
  'bft-Latn': 'Purgi (Latin)',
  'bft-Arab': 'Purgi (Perso-Arabic)',
  'bft-Tibt': 'Purgi (Tibetan)',
};

/**
 * A bundle is empty until its CSV column is filled — see `scripts/i18n-export.py`.
 * i18next falls back to `en` per key, so a half-filled bundle degrades one string at a
 * time rather than all at once, which is what makes translating incrementally safe.
 */
const resources = {
  en: { translation: en },
  ur: { translation: ur },
  'bft-Latn': { translation: bftLatn },
  'bft-Arab': { translation: bftArab },
  'bft-Tibt': { translation: bftTibt },
};

/**
 * No phone reports `bft-*`, so Purgi is only ever reached by choosing it. Urdu and
 * English can arrive from the device.
 *
 * The script subtag is ignored on the way in deliberately: a device set to `ur-PK`
 * means Urdu, and a device claiming a Purgi variant is claiming more than Android knows.
 */
function deviceLanguage(): Language {
  const code = getLocales()[0]?.languageCode ?? 'en';
  return code === 'ur' ? 'ur' : 'en';
}

/**
 * The language to start in: what was chosen last, else what the device asks for.
 *
 * Read synchronously, before `init`, and that is not an optimisation. `theme/tokens`
 * builds the type scale from `currentFaces()` the moment it is imported, so a language
 * that arrives later gets its strings and never its faces — Purgi (Latin) rendered
 * upright on the device for exactly that reason. See `lib/language-store`.
 */
function startingLanguage(): Language {
  const stored = readLanguageSync();
  return stored && (SUPPORTED as readonly string[]).includes(stored)
    ? (stored as Language)
    : deviceLanguage();
}

void i18n.use(initReactI18next).init({
  resources,
  lng: startingLanguage(),
  /**
   * **Purgi falls back through Urdu, not straight to English.**
   *
   * Seen on the device: with Perso-Arabic Purgi chosen — 9 strings of 837 — every
   * other label came up in English, on a screen already set right-to-left and already
   * drawing Nastaliq. A reader who reads Perso-Arabic almost certainly reads Urdu, and
   * Urdu is 836 of 837 done. Sending them to English instead is sending them to a
   * script they may not read at all, to say something that was already available in
   * one they do.
   *
   * The Tibetan register goes the same way for the same reason — a Purgi speaker in
   * Kargil reading Bhoti script reads Urdu long before English — and the Latin
   * register does not, because its reader chose the Latin alphabet and Urdu's script
   * would be the surprise there.
   *
   * English remains the last resort everywhere, because it is the only bundle that is
   * complete by construction.
   */
  fallbackLng: {
    'bft-Arab': ['ur', 'en'],
    'bft-Tibt': ['ur', 'en'],
    default: ['en'],
  },
  interpolation: { escapeValue: false },
  returnNull: false,
});

/**
 * The script the app is rendering in right now.
 *
 * Read once, at module load, by `theme/tokens` — which is why it is a function here and
 * not a constant exported from a module that may be imported before `init` has run.
 *
 * A change of script needs a relaunch, the same as a change of direction, and for the
 * same kind of reason: the type scale is a frozen object that 57 screens read directly,
 * so the faces and their line heights are resolved once rather than re-derived on every
 * render. `applyLanguage` already asks for that relaunch whenever direction flips, which
 * covers Urdu; the picker must ask for it on any script change.
 */
export function currentScript(): 'latin' | 'arabic' | 'tibetan' {
  return SCRIPT_OF[i18n.language as Language] ?? 'latin';
}

/** The language i18next settled on, narrowed to one this app actually ships. */
export function currentLanguage(): Language {
  const lang = i18n.language as Language;
  return (SUPPORTED as readonly string[]).includes(lang) ? lang : 'en';
}

export type FaceSet = 'latin' | 'latinItalic' | 'arabic' | 'tibetan';

/**
 * Which set of faces a language is drawn in.
 *
 * Not the same question as the script: Purgi in Latin letters uses the same alphabet as
 * English, so with the same type on both there is no way to tell, on a screen, which of
 * the two you are reading — and while most strings still fall back to English, no way to
 * tell translated from untranslated either. Purgi is set in italics for that reason, and
 * the whole locale leans into them, the fallen-back English included.
 *
 * That is deliberate rather than the cheap half of it. Slanting only the strings that
 * came from the Purgi bundle would report translation progress: useful to a translator,
 * noise to a villager, who did not ask which strings are finished and would read a mixed
 * screen as a new kind of breakage. The italics say which language you are in.
 */
export const FACE_SET_OF: Record<Language, FaceSet> = {
  en: 'latin',
  ur: 'arabic',
  'bft-Latn': 'latinItalic',
  'bft-Arab': 'arabic',
  'bft-Tibt': 'tibetan',
};

export function currentFaces(): FaceSet {
  return FACE_SET_OF[currentLanguage()];
}

export function isRTL(lang: Language) {
  return RTL.includes(lang);
}

/**
 * Switching direction needs a full reload — `I18nManager.forceRTL` only takes effect on
 * the next launch, and React Native will happily render a half-mirrored layout until then.
 *
 * **`forceRTL` is a persisted native flag, not session state.** That is the part worth
 * knowing: it survives force-stops and relaunches until something sets it back. Choose
 * Urdu, then choose Purgi, then relaunch, and the app comes up in a left-to-right
 * language with a right-to-left layout — reversed tab bar, right-aligned headings, and
 * `-12°` rendered as `12°-` because bidi reorders the sign. It stays that way for ever,
 * because nothing on the launch path ever disagreed with it. Seen on the device,
 * exactly so.
 *
 * Hence `syncDirection`, which every launch calls, and hence this returning whether a
 * relaunch is owed rather than quietly leaving the screen half-mirrored.
 */
export function applyLanguage(lang: Language): { needsRestart: boolean } {
  // Read before the switch: this is what the type scale was built from.
  const before = currentFaces();

  void i18n.changeLanguage(lang);

  const { needsRestart: directionChanged } = syncDirection(lang);

  /**
   * A relaunch is owed for the faces as well as the direction.
   *
   * `theme/tokens` resolves the family and the line heights **once**, at import, because
   * 59 screens read `type.*` as a frozen object. So English → Purgi (Latin) changes the
   * strings and leaves them upright, and English → Purgi (Tibetan) leaves them on Latin
   * line heights — in both cases silently, and in neither case does the direction flip to
   * ask for the relaunch that would fix it. Only Urdu happened to work, and only because
   * it is the one that is also right-to-left.
   */
  return { needsRestart: directionChanged || currentFaces() !== before };
}

/**
 * Make the native layout direction agree with a language, and say whether the app has to
 * restart for it to take.
 *
 * Separate from `applyLanguage` because the launch path needs the reconciliation without
 * the language change: by then i18next is already on the stored language, and what may
 * still be wrong is the flag left behind by a choice made in a previous session.
 */
export function syncDirection(lang: Language): { needsRestart: boolean } {
  const shouldBeRTL = isRTL(lang);
  if (I18nManager.isRTL === shouldBeRTL) return { needsRestart: false };

  I18nManager.allowRTL(shouldBeRTL);
  I18nManager.forceRTL(shouldBeRTL);
  return { needsRestart: true };
}

/**
 * Screens import `useTranslation` from here, not from `react-i18next` directly.
 *
 * expo-router evaluates route modules independently of the root layout, so a screen can
 * render before the layout's side-effect import has registered the i18next instance —
 * which produces a NO_I18NEXT_INSTANCE warning and untranslated strings on first paint.
 * Re-exporting through this module makes the dependency explicit: importing the hook
 * imports the initialisation, in that order, every time.
 */
export { useTranslation } from 'react-i18next';

export default i18n;
