import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import { readSettingSync, writeSettingSync } from '@/lib/settings-store';

import { observanceOpen, seasonOfYear, type Observance } from './season';
import { toHijri } from '@/lib/hijri';
import type { Season } from './tokens';
import { useNow } from '@/lib/use-now';

/**
 * The one theme choice, and the palette it resolves to (spec 03.6).
 *
 * Six options, one of them picked — the same shape as the light/dark rows it grew out
 * of, because that shape is the one a reader already understands. It replaces three
 * rows plus three switches in a second card, where the switches were the awkward half:
 * Muharram is one month a year and Eid is six days, so for the rest of the year both
 * of them changed nothing a reader could see, and a switch whose effect is invisible
 * reads as a broken switch.
 *
 * **Choosing an observance applies it, rather than arming it.** That is the trade this
 * shape makes and it is worth stating: the old switches meant "theme the app when
 * Muharram comes", resolved against the district's own moon-sighting correction. A
 * list of six cannot say that — a tick either is the theme or is not. So Muharram and
 * Eid are now looks a person turns on when they want them, which also means they can
 * finally be seen on any day of the year, which nothing before this could do.
 *
 * **The change is immediate and asks for no relaunch**, unlike the language picker next
 * door. Colour is read per render through `useColors`; the type scale is resolved once
 * at import, which is why a script change needs a restart and this does not.
 */

export const THEME_CHOICES = [
  'system', 'light', 'dark', 'seasonal', 'muharram', 'eid',
] as const;
export type ThemeChoice = (typeof THEME_CHOICES)[number];

/** The three that answer "which of light and dark", rather than "which palette". */
export const SCHEME_CHOICES = ['system', 'light', 'dark'] as const;

const KEY = 'scheme';

// An hour is plenty: the only thing that moves without a tap is the turn of a season.
const TICK_MS = 60 * 60 * 1000;

function isChoice(value: string | null): value is ThemeChoice {
  return value !== null && (THEME_CHOICES as readonly string[]).includes(value);
}

/**
 * The stored choice, or `system` when none has been made or storage is unavailable.
 *
 * The try/catch is not decoration. This runs inside the provider's `useState`
 * initialiser, which is the first render of the whole app — anything thrown here is a
 * white screen on launch with no error visible to the user, which is a fault this
 * project has already shipped once by a different route. The colour of a screen is never
 * worth that, so every failure resolves to the default.
 *
 * `system`, `light` and `dark` are the values this key already held, so a phone that
 * chose one of them before keeps it. The key is reused rather than renamed for exactly
 * that reason.
 */
export function storedThemeChoice(): ThemeChoice {
  try {
    const value = readSettingSync(KEY);
    return isChoice(value) ? value : 'system';
  } catch {
    return 'system';
  }
}

type Contract = {
  choice: ThemeChoice;
  setChoice: (next: ThemeChoice) => void;
  /** The palette the choice resolves to right now. */
  season: Season;
  /** Whether each observance may be chosen today. */
  open: Record<Observance, boolean>;
};

const ThemeContext = createContext<Contract>({
  choice: 'system',
  setChoice: () => {},
  season: 'base',
  open: { muharram: false, eid: false },
});

export function ThemeChoiceProvider({ children }: { children: ReactNode }) {
  const [choice, set] = useState<ThemeChoice>(storedThemeChoice);

  const setChoice = useCallback((next: ThemeChoice) => {
    writeSettingSync(KEY, next); // written first — survives a crash on the same tap
    set(next);
  }, []);

  const now = useNow(TICK_MS);

  const open = useMemo<Record<Observance, boolean>>(() => {
    const date = new Date(now);
    const h = (d: Date) => toHijri(d);
    return {
      muharram: observanceOpen(date, 'muharram', h),
      eid: observanceOpen(date, 'eid', h),
    };
  }, [now]);

  /**
   * An observance chosen once must not theme the app for ever. The stored choice is
   * left alone — someone who picked Muharram keeps it, and it comes back next year
   * without being asked for again — but outside its window it resolves to the base
   * palette, so the app simply looks ordinary in between.
   */
  const season = useMemo<Season>(() => {
    if (choice === 'muharram') return open.muharram ? 'muharram' : 'base';
    if (choice === 'eid') return open.eid ? 'eid' : 'base';
    if (choice === 'seasonal') return seasonOfYear(new Date(now).getMonth());
    return 'base';
  }, [choice, now, open]);

  const value = useMemo(
    () => ({ choice, setChoice, season, open }),
    [choice, setChoice, season, open],
  );
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useThemeChoice(): Contract {
  return useContext(ThemeContext);
}

/** The season alone, for the palette. */
export function useSeason(): Season {
  return useContext(ThemeContext).season;
}
