import { useColorScheme } from 'react-native';

import { useSchemeChoice } from './scheme-choice';
import { semantic, type Scheme } from './tokens';

/**
 * React Native reports `'unspecified'` and `null` alongside light/dark. Both mean "the OS
 * has no opinion", which for us is light. Normalising once here keeps every screen from
 * repeating the coalesce — and keeps `Scheme` a closed two-value union, so a missing dark
 * value in the palette is a type error rather than a washed-out screen in the field.
 *
 * A stored choice of `light` or `dark` overrides the device; `system` defers to it. This
 * is the one place that resolves the two, which is why every screen gets the override for
 * free and why none of them had to change to gain it.
 */
export function useScheme(): Scheme {
  const device = useColorScheme();
  const { choice } = useSchemeChoice();

  if (choice !== 'system') return choice;
  return device === 'dark' ? 'dark' : 'light';
}

/** Convenience: the semantic palette for the current scheme. */
export function useColors() {
  return semantic(useScheme());
}
