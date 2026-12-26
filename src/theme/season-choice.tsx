import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import { useHijriOffset } from '@/api/calendar';
import { useMyProfile } from '@/api/profile';
import { readSettingSync, writeSettingSync } from '@/lib/settings-store';
import { useNow } from '@/lib/use-now';
import { useSession } from '@/store/session';

import { DEFAULT_SEASON_PREFS, resolveSeason, type SeasonPrefs } from './season';
import type { Season } from './tokens';

const KEY = 'seasonPrefs';

/** An hour is far finer than a palette that turns over at midnight needs. */
const TICK_MS = 60 * 60 * 1000;

/**
 * The stored preferences, or the defaults.
 *
 * This runs in the provider's `useState` initialiser, at the app's first render, so a
 * throw here is a white screen on launch rather than a theme that falls back. A row
 * that no longer parses — a half-written write, a shape from an older build — is the
 * defaults, not a crash.
 */
export function storedSeasonPrefs(): SeasonPrefs {
  try {
    const raw = readSettingSync(KEY);
    if (!raw) return DEFAULT_SEASON_PREFS;
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) return DEFAULT_SEASON_PREFS;
    const value = parsed as Partial<Record<keyof SeasonPrefs, unknown>>;
    return {
      seasons:
        typeof value.seasons === 'boolean'
          ? value.seasons
          : DEFAULT_SEASON_PREFS.seasons,
      muharram:
        typeof value.muharram === 'boolean'
          ? value.muharram
          : DEFAULT_SEASON_PREFS.muharram,
      eid: typeof value.eid === 'boolean' ? value.eid : DEFAULT_SEASON_PREFS.eid,
    };
  } catch {
    return DEFAULT_SEASON_PREFS;
  }
}

type Contract = {
  prefs: SeasonPrefs;
  setPrefs: (next: SeasonPrefs) => void;
  /** What to draw right now. */
  season: Season;
};

const SeasonContext = createContext<Contract>({
  prefs: DEFAULT_SEASON_PREFS,
  setPrefs: () => {},
  season: 'base',
});

/**
 * Resolves the season once, above the navigator, and hands it down.
 *
 * Doing it here rather than inside `useColors` matters: the offset is a query, and
 * twenty-odd screens each calling it would be twenty subscriptions to answer one
 * question. The offset is absent on a cold start and arrives a moment later, which moves
 * the season only on the day a month turns over — the right failure, since the
 * alternative is holding the whole app behind a network round trip to know what colour
 * it is.
 */
export function SeasonChoiceProvider({ children }: { children: ReactNode }) {
  const [prefs, set] = useState<SeasonPrefs>(storedSeasonPrefs);

  const setPrefs = useCallback((next: SeasonPrefs) => {
    writeSettingSync(KEY, JSON.stringify(next)); // written first — survives a crash
    set(next);
  }, []);

  const { session } = useSession();
  const profile = useMyProfile(session?.user.id);
  const offset = useHijriOffset(profile.data?.village_id ?? null);

  const now = useNow(TICK_MS);
  const season = useMemo(
    () => resolveSeason(new Date(now), offset.data ?? 0, prefs),
    [now, offset.data, prefs],
  );

  const value = useMemo(() => ({ prefs, setPrefs, season }), [prefs, setPrefs, season]);
  return <SeasonContext.Provider value={value}>{children}</SeasonContext.Provider>;
}

export function useSeasonChoice(): Contract {
  return useContext(SeasonContext);
}

/** The season alone, for the palette. */
export function useSeason(): Season {
  return useContext(SeasonContext).season;
}
