import { requireOptionalNativeModule } from 'expo-modules-core';

/**
 * One coordinate, once (spec 02.2, design `screens-location.jsx`).
 *
 * This exists for a single screen: the village picker, where someone standing in their
 * own village can skip a four-level cascade. Nothing else in Bespa asks where anyone is,
 * and nothing stores a coordinate — the fix is read, turned into a village *proposal*,
 * and dropped. That is the whole of the privacy story, and it is why the permission is
 * foreground-only and asked at the moment it is used rather than at launch.
 *
 * `expo-location` is loaded on first use and its absence is not an error, the same way
 * `push.ts` treats `expo-notifications`: the module is native, so a development build
 * made before it was added does not contain it, and a top-level import would take the
 * whole app down with "Cannot find native module 'ExpoLocation'" rather than disabling
 * one button.
 */

type LocationModule = typeof import('expo-location');

let cached: LocationModule | null | undefined;

function locationModule(): LocationModule | null {
  if (cached !== undefined) return cached;

  // Asked of the native side before importing the JS that assumes it. `requireNativeModule`
  // throws from inside the package's own module body, and catching a throw across that
  // boundary under Metro proved unreliable.
  if (!requireOptionalNativeModule('ExpoLocation')) {
    cached = null;
    return cached;
  }

  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    cached = require('expo-location') as LocationModule;
  } catch {
    cached = null;
  }
  return cached;
}

/**
 * Whether the button should be offered at all. False on a build without the native
 * module — offering a shortcut that cannot work is worse than not offering one.
 */
export function canLocate(): boolean {
  return locationModule() !== null;
}

export type Fix = {
  lat: number;
  lon: number;
  /**
   * The radius in metres the handset thinks the truth lies within, when it says.
   *
   * Carried because a coordinate without it cannot be judged. The same two numbers
   * mean "outside this house" from GPS and "somewhere in this valley" from a cell
   * tower, and nothing in the pair says which.
   */
  accuracyM?: number;
};

export type FixResult =
  | { status: 'ok'; fix: Fix }
  /** The user said no. Not an error: the cascade below still works. */
  | { status: 'denied' }
  /** No native module, or location is switched off on the handset. */
  | { status: 'unsupported' }
  | { status: 'failed' };

/**
 * A coordinate only if the user has already said yes.
 *
 * Places (spec 03.2) shows how far away each place is, which is worth having and is not
 * worth a permission dialog nobody asked for: a list of the village's shops must not
 * open with a system prompt. Anyone who used the picker's "use my location" during
 * onboarding has already granted it, so for them the distances are free.
 *
 * `getForegroundPermissionsAsync` reads the current grant without prompting, which is the
 * whole difference from `getFix` below.
 */
export async function getFixIfAllowed(): Promise<FixResult> {
  const location = locationModule();
  if (!location) return { status: 'unsupported' };

  try {
    if (!(await location.getForegroundPermissionsAsync()).granted) {
      return { status: 'denied' };
    }
  } catch {
    return { status: 'failed' };
  }

  return getFix();
}

/**
 * Asks permission if needed and returns one coordinate.
 *
 * `Balanced` accuracy rather than `Highest`: a village is hundreds of metres across, and
 * the high-accuracy modes keep the GPS radio on for far longer — which on these handsets
 * is a visible battery cost for precision nobody needs. The last known position is
 * accepted when it is recent, because inside a stone house a fresh fix can take a minute
 * that the user will spend looking at a spinner.
 */
export async function getFix(): Promise<FixResult> {
  return fix({ precise: false });
}

/**
 * A coordinate good enough to draw on a map.
 *
 * `getFix` above is tuned for picking your village: `Balanced` accuracy and any last
 * known position under five minutes old, because a village is hundreds of metres
 * across and the GPS radio is expensive on these handsets. Live tracking reused it,
 * and on this test phone it published three positions — two agreeing to 87 metres and
 * one **8.2 kilometres** away. That third one was a cached tower fix, and the map drew
 * it as confidently as the other two.
 *
 * So: the GPS radio, and a cached position only when it is both fresh and sharp. A
 * driver sharing their position has already decided to spend the battery.
 */
export async function getPreciseFix(): Promise<FixResult> {
  return fix({ precise: true });
}

/** Anything looser than this is not worth drawing on a map of a village. */
export const USABLE_ACCURACY_M = 100;

async function fix(opts: { precise: boolean }): Promise<FixResult> {
  const location = locationModule();
  if (!location) return { status: 'unsupported' };

  try {
    const existing = await location.getForegroundPermissionsAsync();
    const granted =
      existing.granted || (await location.requestForegroundPermissionsAsync()).granted;
    if (!granted) return { status: 'denied' };

    // Location switched off at the system level: asking for a fix would hang.
    if (!(await location.hasServicesEnabledAsync())) return { status: 'unsupported' };

    const last = await location.getLastKnownPositionAsync({
      maxAge: opts.precise ? 1000 * 30 : 1000 * 60 * 5,
      // The argument that was missing. Without it the cache will happily hand back a
      // tower fix accurate to two kilometres, which satisfies "recent" and nothing else.
      requiredAccuracy: opts.precise ? 100 : undefined,
    });

    const position =
      last ??
      (await location.getCurrentPositionAsync({
        accuracy: opts.precise ? location.Accuracy.High : location.Accuracy.Balanced,
      }));

    return {
      status: 'ok',
      fix: {
        lat: position.coords.latitude,
        lon: position.coords.longitude,
        accuracyM: position.coords.accuracy ?? undefined,
      },
    };
  } catch {
    // A fix fails routinely — indoors, in a narrow valley, with the radio cold. The
    // picker is the fallback and it is always right there.
    return { status: 'failed' };
  }
}
