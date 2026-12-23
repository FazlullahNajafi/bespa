/**
 * A downloaded update actually gets launched.
 *
 * This file exists because the thing it covers failed silently for a whole day.
 * `expo-updates` fetched three separate updates to a preview build, logged
 * `NEW_UPDATE_LOADED` for each, and finished every single startup reporting
 * `isUpdatePending=true` — six cold starts, and the app was still running the bundle
 * baked into the APK. Nothing was broken in a way anything could see: the app worked,
 * the updates downloaded, and the fixes simply never arrived.
 *
 * The asymmetry is what makes it worth asserting. Failing to restart when a bundle is
 * waiting is invisible — the app carries on and the fix never lands. Restarting when
 * nothing is waiting is a reload loop on a villager's phone. Both directions are
 * checked here for that reason.
 */

import { applyPendingUpdate } from './apply-update';

// Prefixed `mock` because jest.mock's factory is hoisted above every other statement
// and may only close over variables named that way.
const mockReloadAsync = jest.fn<Promise<void>, []>(() => Promise.resolve());

jest.mock('expo-updates', () => ({
  reloadAsync: () => mockReloadAsync(),
}));


describe('applyPendingUpdate', () => {
  // Jest runs with __DEV__ true, which is the dev-client case and not the one that
  // ships. Each test says plainly which build it is talking about.
  const asBuild = (dev: boolean) => {
    (globalThis as unknown as { __DEV__: boolean }).__DEV__ = dev;
  };

  beforeEach(() => {
    mockReloadAsync.mockClear();
    mockReloadAsync.mockImplementation(() => Promise.resolve());
  });

  afterEach(() => asBuild(true));

  it('restarts when a bundle is downloaded and waiting', async () => {
    asBuild(false);
    await expect(applyPendingUpdate(true)).resolves.toEqual({ restarting: true });
    expect(mockReloadAsync).toHaveBeenCalledTimes(1);
  });

  it('does nothing at all when none is waiting — the ordinary launch', async () => {
    asBuild(false);
    await expect(applyPendingUpdate(false)).resolves.toEqual({ restarting: false });
    expect(mockReloadAsync).not.toHaveBeenCalled();
  });

  it('carries on with the bundle it has when the reload fails', async () => {
    asBuild(false);
    // Whatever the reason, the app that is already running is the one that works. A
    // thrown error here would hold the splash screen over a working app for ever.
    mockReloadAsync.mockImplementation(() => Promise.reject(new Error('no update to launch')));
    await expect(applyPendingUpdate(true)).resolves.toEqual({ restarting: false });
  });

  it('never restarts a development build, pending or not', async () => {
    // The bundle comes from Metro over the cable there, so `isUpdatePending` describes
    // nothing real and a reload would fight Fast Refresh on every save.
    await expect(applyPendingUpdate(true)).resolves.toEqual({ restarting: false });
    expect(mockReloadAsync).not.toHaveBeenCalled();
  });
});
