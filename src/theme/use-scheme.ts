import { useColorScheme } from 'react-native';

import { useSeason, useThemeChoice } from './theme-choice';
import { SEASONS_FORCING_DARK, semantic, type Scheme } from './tokens';

/**
 * React Native reports `'unspecified'` and `null` alongside light/dark. Both mean "the OS
 * has no opinion", which for us is light. Normalising once here keeps every screen from
 * repeating the coalesce — and keeps `Scheme` a closed two-value union, so a missing dark
 * value in the palette is a type error rather than a washed-out screen in the field.
 *
 * A stored choice of `light` or `dark` overrides the device; `system` defers to it. This
 * is the one place that resolves the two, which is why every screen gets the override for
 * free and why none of them had to change to gain it.
 *
 * `useDeviceScheme` is the same normalisation without the override, for the one caller
 * that has to report what the *phone* says rather than what the app is drawing: the
 * "Follow my phone" row. Reading `useScheme()` there made it answer with its own
 * output, so choosing Dark made the row claim the phone was dark.
 */
export function useDeviceScheme(): Scheme {
  const device = useColorScheme();
  return device === 'dark' ? 'dark' : 'light';
}

export function useScheme(): Scheme {
  const device = useDeviceScheme();
  const { choice } = useThemeChoice();
  const season = useSeason();

  // Muharram reads black, so it overrules everything else. This is the only season that
  // does, and the way out is to choose another theme rather than to force it light — a
  // light Muharram palette is not defined, and inventing one here would put a mourning
  // theme on parchment.
  if (SEASONS_FORCING_DARK.includes(season)) return 'dark';

  // `seasonal` and `eid` say which palette, not which of light and dark, so they fall
  // through to the phone the way `system` does.
  if (choice === 'light' || choice === 'dark') return choice;
  return device;
}

/** Convenience: the semantic palette for the current scheme and season. */
export function useColors() {
  return semantic(useScheme(), useSeason());
}
