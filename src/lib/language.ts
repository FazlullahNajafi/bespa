import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Updates from 'expo-updates';

import { SUPPORTED, type Language } from '@/i18n';
import { readLanguageSync, writeLanguageSync } from '@/lib/settings-store';

/**
 * The language the user chose, remembered across launches.
 *
 * AsyncStorage rather than SecureStore: which language someone reads in is not a secret,
 * and the session's reasons for the Keychain — a shared handset, a token worth stealing —
 * do not apply. It sits beside the query cache, which is the same class of data.
 *
 * **It cannot be read before i18next initialises.** AsyncStorage is async and
 * `i18n.init` runs at import, so the first paint of a cold start is always in the device
 * language, and the stored choice is applied a tick later. That is visible as a flicker
 * on the splash and nowhere else, because the root layout holds the splash until the
 * read has finished.
 *
 * The deeper consequence is in `theme/tokens`, which resolves the script **once**, at
 * import, before this has been read. So a stored language whose script differs from the
 * device's gets the right strings and the previous script's metrics until the next
 * launch — which is exactly the case `applyLanguage` already demands a restart for, and
 * why the picker asks for one.
 */

const KEY = 'bespa.language';

function isSupported(value: string | null): value is Language {
  return value !== null && (SUPPORTED as readonly string[]).includes(value);
}

/** The stored choice, or null when the user has never made one. */
export async function storedLanguage(): Promise<Language | null> {
  // The synchronous store is authoritative — i18n has already started from it.
  const sync = readLanguageSync();
  if (isSupported(sync)) return sync;

  try {
    const value = await AsyncStorage.getItem(KEY);
    // A locale that was removed between app versions must not strand someone in a
    // language that no longer has a bundle. Unknown reads as "never chose".
    return isSupported(value) ? value : null;
  } catch {
    // A failed read is not worth a crash on launch; the device language is a fine answer.
    return null;
  }
}

export async function rememberLanguage(lang: Language): Promise<void> {
  // Written to both: the synchronous store is what the next launch reads before the type
  // scale is built, and AsyncStorage is kept so a build that predates the sync store
  // still finds the choice where it left it.
  writeLanguageSync(lang);
  try {
    await AsyncStorage.setItem(KEY, lang);
  } catch {
    // The choice still applies to this session, and the sync store already has it.
  }
}

/**
 * Restart the app so a direction change can take effect.
 *
 * `I18nManager.forceRTL` is read by the native side when the React root is created, so
 * nothing short of a relaunch applies it. `expo-updates` can do that from inside the app,
 * which is worth a great deal here: the alternative is a screen telling a villager to
 * find the recents button and swipe Bespa away, in a language that may be half-English
 * because they just switched to a bundle that is 20% filled.
 *
 * It can fail — in a dev client without an update context, or if the module is
 * unavailable — so the caller keeps its written instructions as the fallback rather than
 * assuming this worked.
 */
export async function restart(): Promise<{ ok: boolean }> {
  try {
    await Updates.reloadAsync();
    return { ok: true };
  } catch {
    return { ok: false };
  }
}
