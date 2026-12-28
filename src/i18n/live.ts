import i18n from 'i18next';

import { supabase } from '@/lib/supabase';
import { readSettingSync, writeSettingSync } from '@/lib/settings-store';

import { SUPPORTED, type Language } from './index';

/**
 * Translations fetched at launch and laid over the bundled bundles.
 *
 * The JSON files in this folder stay exactly as they are and remain the floor: this
 * only ever adds. A key the table does not carry keeps whatever `ur.json` has; a key
 * neither has falls back to English, as it always did. There is no state in which this
 * makes a screen blank, which is the only property that matters for something that
 * reaches a phone without passing through a build.
 *
 * **Why a layer at all.** Purgi is at 18% in Latin, 1% in Perso-Arabic and 0% in
 * Tibetan, and the route a string took to get here was export → spreadsheet → import →
 * commit → OTA, every step of it on one laptop in another state. A translator in
 * Kargil now types a phrase and it is on phones the next time they open the app.
 *
 * **It is cached on disk and read before the network.** The fetch is one request for
 * one locale, but a villager on a 2G edge of a valley should not wait on it, and
 * someone opening the app in a place with no signal at all should still get the
 * phrases that arrived last week. So: apply the cache immediately, then fetch, then
 * apply again if anything changed.
 *
 * **English is never fetched.** It is the source, the table forbids the locale, and a
 * round trip to be told what is already compiled in would be a waste of a request on
 * a connection that cannot spare one.
 */

const CACHE_KEY = 'live-translations';

type Cached = { locale: string; at: number; phrases: Record<string, string> };

function nest(flat: Record<string, string>): Record<string, unknown> {
  const root: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(flat)) {
    const parts = key.split('.');
    let node = root;
    for (const part of parts.slice(0, -1)) {
      if (typeof node[part] !== 'object' || node[part] === null) node[part] = {};
      node = node[part] as Record<string, unknown>;
    }
    node[parts[parts.length - 1]] = value;
  }
  return root;
}

function apply(locale: string, phrases: Record<string, string>) {
  if (Object.keys(phrases).length === 0) return;
  // deep: true, overwrite: true — the layer wins over the bundled string for a key it
  // carries, and leaves every other key alone.
  i18n.addResourceBundle(locale, 'translation', nest(phrases), true, true);
  // i18next does not re-render on a resource change by itself.
  void i18n.changeLanguage(i18n.language);
}

function readCache(): Cached | null {
  const raw = readSettingSync(CACHE_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Cached;
    return parsed && typeof parsed.locale === 'string' && parsed.phrases ? parsed : null;
  } catch {
    // A corrupt cache is not worth a crash on launch; the bundled strings are right
    // there and the fetch below will rewrite it.
    return null;
  }
}

/** Put last launch's phrases on screen before the network is touched. */
export function applyCachedTranslations(language: Language) {
  const cached = readCache();
  if (cached?.locale === language) apply(language, cached.phrases);
}

/**
 * Fetch this locale's layer and apply it.
 *
 * Every failure resolves to "leave the bundled strings alone". A translator's work not
 * arriving is a disappointment; a failed request taking the app's words with it is a
 * broken phone in a village, and the second is not worth risking for the first.
 */
export async function refreshTranslations(language: Language): Promise<number> {
  if (language === 'en' || !(SUPPORTED as readonly string[]).includes(language)) return 0;
  try {
    const { data, error } = await supabase
      .from('translations')
      .select('key, text')
      .eq('locale', language);
    if (error || !data) return 0;

    const phrases: Record<string, string> = {};
    for (const row of data as { key: string; text: string }[]) phrases[row.key] = row.text;

    apply(language, phrases);
    writeSettingSync(
      CACHE_KEY,
      JSON.stringify({ locale: language, at: Date.now(), phrases } satisfies Cached),
    );
    return Object.keys(phrases).length;
  } catch {
    return 0;
  }
}
