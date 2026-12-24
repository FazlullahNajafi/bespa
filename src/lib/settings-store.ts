import { Platform } from 'react-native';
import * as SQLite from 'expo-sqlite';

/**
 * Settings that have to be read **synchronously**, before React runs.
 *
 * Two live here — the chosen language and the chosen colour scheme — for the same
 * reason, which the language case states most sharply.
 *
 * It has to be synchronous, and that is the whole reason this file exists rather than an
 * AsyncStorage key. The ordering is unforgiving:
 *
 *   1. `i18n/index.ts` calls `i18n.init` at import — synchronously, because a screen can
 *      render before the root layout's side effects have run.
 *   2. `theme/tokens.ts` reads `currentFaces()` at import, once, because 59 screens read
 *      `type.*` as a frozen object.
 *   3. Only then can anything `await` a stored value.
 *
 * So a language read asynchronously arrives after the type scale has already been built
 * from the *device* language. The strings switch and the faces do not. Choosing Purgi
 * (Latin) gave upright DM Sans on a real phone, and restarting did not help, because the
 * restart lands in the same order — the faces could never be anything but the device's.
 * Urdu appeared to work only because its direction flip forced a relaunch and
 * `I18nManager` is itself a persisted native flag.
 *
 * SQLite because `expo-sqlite` is already a dependency — the outbox is built on it — and
 * it is the only storage here with a synchronous read. One row, one column.
 *
 * **Every call is guarded.** On web `openDatabaseSync` reaches for a wasm build that this
 * project does not ship, and in a test there is no native module at all. A failure here
 * must cost the user their language preference and nothing else, so each path falls back
 * to "no choice stored" rather than throwing on the import that every screen depends on.
 */

const FILE = 'bespa-settings.db';

let db: SQLite.SQLiteDatabase | null = null;
let tried = false;

function open(): SQLite.SQLiteDatabase | null {
  if (tried) return db;
  tried = true;

  // Web has no synchronous SQLite here, and nothing on web needs a remembered language.
  if (Platform.OS === 'web') return null;

  try {
    const opened = SQLite.openDatabaseSync(FILE);
    opened.execSync('create table if not exists settings (key text primary key, value text)');
    db = opened;
  } catch {
    db = null;
  }
  return db;
}

/** A stored setting, or null when none has been chosen or storage is unavailable. */
export function readSettingSync(key: string): string | null {
  try {
    const row = open()?.getFirstSync<{ value: string }>(
      'select value from settings where key = ?',
      key,
    );
    return row?.value ?? null;
  } catch {
    return null;
  }
}

export function writeSettingSync(key: string, value: string): void {
  try {
    open()?.runSync(
      'insert into settings (key, value) values (?, ?) on conflict (key) do update set value = excluded.value',
      key,
      value,
    );
  } catch {
    // The choice still applies to this session; it is the next launch that forgets.
  }
}

export const readLanguageSync = (): string | null => readSettingSync('language');
export const writeLanguageSync = (tag: string): void => writeSettingSync('language', tag);
