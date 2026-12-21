import { useEffect, useMemo, useRef } from 'react';
import { StyleSheet, TurboModuleRegistry, View } from 'react-native';
import type WebViewType from 'react-native-webview';

import { mapPage } from '@/components/osm-map-page';
import type { Point } from '@/lib/distance';

type Props = {
  /** Where the van last said it was. The map opens here. */
  van: Point;
  /** How far that might be out, in metres. Null when the handset did not say. */
  vanAccuracyM: number | null;
  /** The reader's own position, if they have allowed it. */
  me: Point | null;
  vanLabel: string;
  meLabel: string;
  /** Painted behind the tiles while they load, and behind the chrome. */
  surface: string;
  text: string;
  primary: string;
  danger: string;
  border: string;
  offlineMessage: string;
};

/**
 * A raster map, drawn from OpenStreetMap tiles inside a WebView.
 *
 * There is no native map in this app and there will not be one: the Android Maps SDK
 * needs a Google Maps key, a key needs a billing account on the Cloud project, and this
 * project has none (see docs/setting-up-the-map.md). Tiles in a WebView need no key and
 * no account, and the system WebView is already resident on the handset — which on a
 * 2 GB phone matters more than the few megabytes of native map code we are not shipping.
 *
 * Hand-rolled rather than Leaflet. Leaflet would have to be inlined into this string or
 * carried as a bundled asset, for pan, pinch and a marker — about 140 KB to do what the
 * Web Mercator formulas below do in forty lines. Zoom is whole steps only; fractional
 * zoom is most of what the rest of a mapping library is for.
 *
 * OpenStreetMap's tile policy asks for a User-Agent that identifies the application and
 * for the attribution to be visible. Both are here. Their tiles are a volunteer-funded
 * service offered for modest use, which three villages are; if Bespa ever grows past
 * that, this is the component that needs a paid tile provider, and nothing else changes.
 */
type WebViewModule = typeof import('react-native-webview');

let cached: WebViewModule | null | undefined;

/**
 * react-native-webview, if this binary has it.
 *
 * Same treatment `lib/location.ts` gives expo-location, and for the same reason: the
 * WebView is native code added in 0.3.0, so every build before that lacks it, and a
 * top-level import takes the whole app down with "RNCWebViewModule could not be found"
 * the moment the router touches this file. One missing map is the correct failure; a
 * crash on opening the live board is not.
 *
 * `getEnforcing` is what throws, so ask with `get`, which answers null.
 */
function webviewModule(): WebViewModule | null {
  if (cached !== undefined) return cached;
  if (!TurboModuleRegistry.get('RNCWebViewModule')) {
    cached = null;
    return cached;
  }
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    cached = require('react-native-webview') as WebViewModule;
  } catch {
    cached = null;
  }
  return cached;
}

/** Whether this build can draw a map at all, so a screen can offer something else. */
export function canDrawMap(): boolean {
  return webviewModule() !== null;
}

export function OsmMap({
  van,
  vanAccuracyM,
  me,
  vanLabel,
  meLabel,
  surface,
  text,
  primary,
  danger,
  border,
  offlineMessage,
}: Props) {
  const webview = useRef<WebViewType>(null);
  const mod = webviewModule();

  // Built once, deliberately.
  //
  // The board behind this screen refetches every twenty seconds. Rebuilding the HTML on
  // each of those would reload the document, which throws away wherever the reader had
  // panned and zoomed to — so the map would snap back to the van every twenty seconds
  // while somebody was trying to look at the road ahead of it. Position updates go in
  // through injectJavaScript instead, below, and the document is never replaced.
  const html = useMemo(
    () => mapPage({ van, vanAccuracyM, me, vanLabel, meLabel, surface, text, primary, danger, border, offlineMessage }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  useEffect(() => {
    webview.current?.injectJavaScript(
      `window.setPositions(${JSON.stringify(van)}, ${JSON.stringify(me)}, ${JSON.stringify(vanAccuracyM)}); true;`,
    );
  }, [van, me, vanAccuracyM]);

  if (!mod) return null;
  const WebView = mod.WebView;

  return (
    <View style={[styles.frame, { borderColor: border, backgroundColor: surface }]}>
      <WebView
        ref={webview}
        source={{ html }}
        originWhitelist={['*']}
        // What OpenStreetMap's tile policy asks to see. A generic WebView UA is the
        // shape of request they block.
        userAgent="Bespa/0.3 (community app for Kargil, Ladakh)"
        style={styles.web}
        // The map is the whole point of the screen; let it have the gestures.
        scrollEnabled={false}
        nestedScrollEnabled={false}
        // No page here navigates anywhere. Anything that tries is not ours.
        onShouldStartLoadWithRequest={(req) => req.url.startsWith('data:') || req.url === 'about:blank'}
        androidLayerType="hardware"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { flex: 1, borderRadius: 12, borderWidth: 1, overflow: 'hidden' },
  web: { flex: 1, backgroundColor: 'transparent' },
});
