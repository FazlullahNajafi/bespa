import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { useSetLiveLocation } from '@/api/rides';
import { USABLE_ACCURACY_M, getPreciseFix } from '@/lib/location';

/**
 * The driver's position loop, held above the screen that starts it.
 *
 * It used to live in `rides/go-live.tsx`'s own effect, which meant the fixes stopped the
 * moment the driver navigated anywhere — to the board, to a notice, to their profile.
 * A driver watching the board to see whether anyone had claimed a seat was, without
 * being told, no longer on it. That is the worst shape a failure can take: the toggle
 * still said "Sharing", and every passenger saw a van parked where it had been minutes
 * ago.
 *
 * **It still stops when the app does.** This is deliberately not a background service.
 * A background-location grant, or a foreground service with its permanent notification,
 * would keep broadcasting from a pocket — and the driver who turns sharing on has not
 * agreed to that. Leaving the app, locking the phone or taking a call ends the fixes
 * within a tick, which is why `AppState` is watched rather than left to the OS to
 * throttle JS timers eventually.
 *
 * So the rule the driver can hold in their head is: Bespa open, the van moves; Bespa
 * away, it stops.
 */

const EVERY_MS = 30_000;

type LiveLocation = {
  /** Whether the driver has position sharing turned on for the ride below. */
  sharing: boolean;
  /** An i18n key explaining why sharing stopped or is not usable, or null. */
  note: string | null;
  /** Turn sharing on for a ride, or off. Off also clears the note. */
  setSharing: (on: boolean) => void;
  /**
   * Which ride the fixes belong to. The go-live screen sets this while it is mounted;
   * the id outlives the screen so the loop keeps running once the driver walks away
   * from it.
   */
  setLiveId: (id: string | null) => void;
};

const Ctx = createContext<LiveLocation>({
  sharing: false,
  note: null,
  setSharing: () => {},
  setLiveId: () => {},
});

export function LiveLocationProvider({ children }: { children: ReactNode }) {
  // Sharing is off until the driver turns it on, and it is not remembered between
  // rides. A setting that persists would mean a driver who agreed once keeps
  // broadcasting on every trip afterwards, which is not what they agreed to.
  const [sharing, setSharingState] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [liveId, setLiveId] = useState<string | null>(null);
  const [active, setActive] = useState(() => AppState.currentState === 'active');

  const post = useSetLiveLocation();
  // Held in a ref and refreshed in an effect, not during render: the interval below
  // must not be torn down and rebuilt every time the mutation object changes identity,
  // which would restart the thirty seconds on every render.
  const postFix = useRef(post);
  useEffect(() => {
    postFix.current = post;
  });

  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => setActive(s === 'active'));
    return () => sub.remove();
  }, []);

  function setSharing(on: boolean) {
    setSharingState(on);
    if (!on) setNote(null);
  }

  useEffect(() => {
    if (!sharing || !liveId || !active) return;
    const ride = liveId;
    let stopped = false;

    async function send() {
      const fix = await getPreciseFix();
      if (stopped) return;
      if (fix.status !== 'ok') {
        // Turning the toggle back off is the honest answer: leaving it on with no
        // position says the van is being tracked when it is not.
        setSharingState(false);
        setNote(fix.status === 'denied' ? 'rides.board.locationDenied' : 'rides.board.locationFailed');
        return;
      }
      // A fix the handset itself calls hopeless is dropped here as well as refused by
      // the server, so the driver is told rather than left watching a toggle that is
      // on while nothing reaches the board.
      if (fix.fix.accuracyM !== undefined && fix.fix.accuracyM > USABLE_ACCURACY_M) {
        setNote('rides.board.locationVague');
        return;
      }
      setNote(null);
      try {
        await postFix.current.mutateAsync({
          liveId: ride,
          lat: fix.fix.lat,
          lng: fix.fix.lon,
          accuracyM: fix.fix.accuracyM,
        });
      } catch {
        // The ride ended or expired under us — 45 minutes passes, or the driver tapped
        // Departed on another device. Stopping is right either way: there is nothing
        // left to post to, and a toggle left on would lie about it.
        if (!stopped) {
          setSharingState(false);
          setNote('rides.board.locationFailed');
        }
      }
    }

    void send();
    const timer = setInterval(() => void send(), EVERY_MS);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [sharing, liveId, active]);

  return <Ctx.Provider value={{ sharing, note, setSharing, setLiveId }}>{children}</Ctx.Provider>;
}

export function useLiveLocation(): LiveLocation {
  return useContext(Ctx);
}
