import * as Updates from 'expo-updates';

/**
 * Apply an update that has already been downloaded and is sitting unused.
 *
 * `expo-updates` is supposed to do this itself: it fetches in the background, marks the
 * new bundle pending, and launches it next time the app starts cold. On this project it
 * does the first two and never the third. Three updates were published to a preview
 * build; the device downloaded each one, logged `NEW_UPDATE_LOADED`, and finished every
 * startup with `isUpdatePending=true` — including startups where it had nothing left to
 * fetch. Six cold starts, and Profile still read `as installed`.
 *
 * So the restart is asked for explicitly. `reloadAsync` launches the newest ready
 * update, which is exactly what the next cold start was meant to do.
 *
 * The caller must not wait on this to decide whether to draw. `reloadAsync` tears down
 * the JS context, so on success its promise never resolves at all — a splash screen held
 * until it settles is a splash screen held for ever. That was tried, and the device sat
 * on a grey rectangle with no crash and nothing in the log.
 *
 * In development it is skipped entirely: the bundle comes from Metro over the cable,
 * `isUpdatePending` means nothing, and reloading would fight Fast Refresh.
 *
 * `pending` comes from `Updates.useUpdates()` — there is no module-level constant for
 * it, only the hook and the native state it reads, which already knows at launch that a
 * bundle is waiting.
 */
export async function applyPendingUpdate(pending: boolean): Promise<{ restarting: boolean }> {
  if (__DEV__ || !pending) return { restarting: false };

  try {
    await Updates.reloadAsync();
    return { restarting: true };
  } catch {
    // A failed reload is not worth holding the splash screen for. The app carries on
    // with the bundle it has, which is the one that was already working.
    return { restarting: false };
  }
}
