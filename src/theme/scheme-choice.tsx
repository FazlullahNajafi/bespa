import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';

import { readSettingSync, writeSettingSync } from '@/lib/settings-store';

/**
 * Light, dark, or whatever the phone says (spec 03.6).
 *
 * **`system` is the default and stays the default**, because the phone already knows
 * things this app does not — a villager who has put Android into dark mode to save an
 * OLED panel, or into light mode because they are reading outdoors in snow glare at
 * 3,000 m, has already answered the question. The override exists for the case the OS
 * cannot express: a shared handset whose owner set one thing and whose reader wants the
 * other, and for anyone whose Android is too old to offer dark mode at all.
 *
 * **It is read synchronously, before the first paint.** Through `settings-store` rather
 * than AsyncStorage: an async read lands after React has already drawn, so the app would
 * open in the device scheme and visibly flip a tick later. A flash of the wrong palette
 * is a defect that only ever appears on a real cold start, so it would survive every
 * amount of testing in a warm reload.
 *
 * The provider wraps the whole app and is what makes a change take effect at once: every
 * screen reads colour through `useColors`, which reads `useScheme`, which reads this —
 * so a tap here re-renders all of them. Unlike a language change, no relaunch is needed,
 * because nothing about the colour scheme is resolved at import the way the type scale is.
 */

export type SchemeChoice = 'system' | 'light' | 'dark';

export const SCHEME_CHOICES: readonly SchemeChoice[] = ['system', 'light', 'dark'];

const KEY = 'scheme';

function isChoice(value: string | null): value is SchemeChoice {
  return value !== null && (SCHEME_CHOICES as readonly string[]).includes(value);
}

/**
 * The stored choice, or `system` when none has been made or storage is unavailable.
 *
 * The try/catch is not decoration. This runs inside the provider's `useState`
 * initialiser, which is the first render of the whole app — anything thrown here is a
 * white screen on launch with no error visible to the user, which is a fault this
 * project has already shipped once by a different route. The colour of a screen is never
 * worth that, so every failure resolves to the default.
 */
export function storedSchemeChoice(): SchemeChoice {
  try {
    const value = readSettingSync(KEY);
    return isChoice(value) ? value : 'system';
  } catch {
    return 'system';
  }
}

type Contract = { choice: SchemeChoice; setChoice: (next: SchemeChoice) => void };

/**
 * The default is deliberately a working value rather than a thrown error. A component
 * rendered in a test, or in some future screen mounted outside the provider, should get
 * the device's scheme and not a crash — the colour of a screen is never worth one.
 */
const SchemeChoiceContext = createContext<Contract>({ choice: 'system', setChoice: () => {} });

export function SchemeChoiceProvider({ children }: { children: ReactNode }) {
  const [choice, set] = useState<SchemeChoice>(storedSchemeChoice);

  const setChoice = useCallback((next: SchemeChoice) => {
    // Written first: if the process dies between the two, the next launch still honours
    // what the user chose, which is the half that is hard to recover.
    writeSettingSync(KEY, next);
    set(next);
  }, []);

  const value = useMemo(() => ({ choice, setChoice }), [choice, setChoice]);

  return <SchemeChoiceContext.Provider value={value}>{children}</SchemeChoiceContext.Provider>;
}

export function useSchemeChoice(): Contract {
  return useContext(SchemeChoiceContext);
}
