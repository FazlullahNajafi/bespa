import { useCallback, useRef, useState } from 'react';

import { PhotoCropper } from '@/components/photo-cropper';

/**
 * The crop screen as one `await`, so a pick-then-crop flow reads in order.
 *
 * ```tsx
 * const cropper = usePhotoCropper();
 * const framed = await cropper.open(picked);   // the file, or null if they backed out
 * ...
 * {cropper.element}
 * ```
 *
 * A hook rather than a route: expo-router has no clean way for a screen to hand a value
 * back to the one that pushed it, and the alternatives — a store, or params carrying a
 * callback id — put the flow in two places for a modal that lives for ten seconds.
 */
export function usePhotoCropper() {
  const [uri, setUri] = useState<string | null>(null);
  const settle = useRef<((value: string | null) => void) | null>(null);

  const open = useCallback((source: string) => {
    setUri(source);
    return new Promise<string | null>((resolve) => {
      settle.current = resolve;
    });
  }, []);

  const finish = useCallback((value: string | null) => {
    setUri(null);
    // Cleared first: a caller that opens the cropper again from inside its own `then`
    // must not have the old resolver still sitting here.
    const done = settle.current;
    settle.current = null;
    done?.(value);
  }, []);

  return {
    open,
    element: uri ? (
      <PhotoCropper uri={uri} onDone={(next) => finish(next)} onCancel={() => finish(null)} />
    ) : null,
  };
}
