import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { PanResponderInstance } from 'react-native';
import {
  Image,
  LayoutChangeEvent,
  Modal,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTranslation } from '@/i18n';
import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { manipulate } from '@/lib/images';
import {
  type Aspect,
  type Rect,
  type Size,
  type Transform,
  clampTransform,
  cropRect,
  frameFor,
  initialTransform,
  isWholeImage,
} from '@/lib/crop';
import { radius, space, type } from '@/theme/tokens';
import { useColors } from '@/theme/use-scheme';

const IDENTITY: Transform = { x: 0, y: 0, scale: 1 };

const RATIOS: { key: string; value: Aspect }[] = [
  { key: 'whole', value: null },
  { key: 'square', value: 1 },
  { key: 'wide', value: 4 / 3 },
  { key: 'tall', value: 3 / 4 },
];

/**
 * Crop a photo before it is sent (spec 03.3's gallery, and a driver's documents).
 *
 * **Cropping is offered, never required.** `images.ts` turned the system cropper off
 * with a reason that still holds — "the photo a villager took is the photo they meant" —
 * so this opens showing the whole photo with the send button already correct. Somebody
 * who wants to frame it can; somebody who does not presses the same button they would
 * have pressed anyway, and the file is passed through untouched rather than re-encoded
 * for no change.
 *
 * **Built on PanResponder rather than gesture-handler.** Both that and Reanimated are in
 * the lockfile, but nothing in `src/` mounts a `GestureHandlerRootView` and there is no
 * babel config naming the worklets plugin — so the gesture stack is unproven here, and
 * its failure mode is a screen where dragging silently does nothing. PanResponder is
 * React Native's own and needs neither. It also means this ships as an OTA update
 * instead of waiting for a build.
 *
 * The maths is all in `lib/crop.ts`, where it can be tested.
 */
export function PhotoCropper({
  uri,
  onDone,
  onCancel,
}: {
  uri: string;
  /** The cropped file, or the original when nothing was changed. */
  onDone: (uri: string) => void;
  onCancel: () => void;
}) {
  const { t } = useTranslation();
  const colors = useColors();
  const insets = useSafeAreaInsets();

  const [image, setImage] = useState<Size | null>(null);
  const [view, setView] = useState<Size | null>(null);
  const [aspect, setAspect] = useState<Aspect>(null);
  const [working, setWorking] = useState(false);
  // Null means "untouched", not "unknown": the transform is then derived from the
  // frame rather than stored, so there is nothing to keep in step with it.
  const [transform, setTransform] = useState<Transform | null>(null);

  // What the gesture callbacks read. They are built once, so without this they would
  // close over the first render's values and the photo would snap back on every touch.
  const live = useRef<{
    transform: Transform;
    image: Size | null;
    frame: Rect | null;
  }>({ transform: { x: 0, y: 0, scale: 1 }, image: null, frame: null });

  // Where the current drag or pinch began. Each move is measured from here rather than
  // from the previous frame, so rounding cannot accumulate into drift over a long one.
  const gesture = useRef<{
    spread: number;
    start: Transform;
    focus: { x: number; y: number };
  } | null>(null);

  useEffect(() => {
    let alive = true;
    Image.getSize(
      uri,
      (w, h) => {
        if (alive) setImage({ w, h });
      },
      // A photo the picker just handed us that cannot be measured is not something the
      // user can act on. Close, and let them send it uncropped.
      () => {
        if (alive) onDone(uri);
      },
    );
    return () => {
      alive = false;
    };
  }, [uri, onDone]);

  const frame = useMemo(
    () => (view && image ? frameFor(view, aspect, image) : null),
    [view, aspect, image],
  );

  // Re-centre whenever the shape of the window changes under the photo.
  //
  // Done during render rather than from an effect. React's own guidance for adjusting
  // state when an input changes — an effect here would paint the photo at the old
  // framing for one frame and then jump, which on a slow handset is visible.
  const shape = `${aspect}|${view?.w}x${view?.h}|${image?.w}x${image?.h}`;
  const [lastShape, setLastShape] = useState(shape);
  if (shape !== lastShape) {
    setLastShape(shape);
    setTransform(null);
  }

  const current = useMemo(
    () => transform ?? (image && frame ? initialTransform(image, frame) : IDENTITY),
    [transform, image, frame],
  );
  // Written after the commit, never during the render. A touch cannot arrive between
  // the two, so the gesture callbacks never see a stale frame.
  useEffect(() => {
    live.current = { transform: current, image, frame };
  }, [current, image, frame]);

  /* eslint-disable react-hooks/refs --
     PanResponder is a React Native API older than these rules and does not fit them.
     Its handlers are created during render but every one of them runs long afterwards,
     on a touch, which is exactly when the refs below must be read: a gesture that
     closed over render-time values would snap the photo back on each move. There is no
     ref access on the render path here, only ref access written on it. */
  // A lazy useState initialiser rather than a ref: it runs exactly once, hands back a
  // stable value, and is not a ref — so none of this is on the render path.
  const [pan] = useState<PanResponderInstance>(() =>
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: () => {
        gesture.current = null;
      },
      onPanResponderMove: (event, state) => {
        const { image: img, frame: fr, transform: now } = live.current;
        if (!img || !fr) return;
        const touches = event.nativeEvent.touches;

        if (touches.length >= 2) {
          const [a, b] = touches;
          const spread = Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY);
          if (!gesture.current || gesture.current.spread === 0) {
            gesture.current = {
              spread,
              start: now,
              focus: {
                x: (a.locationX + b.locationX) / 2,
                y: (a.locationY + b.locationY) / 2,
              },
            };
            return;
          }
          const { start, focus } = gesture.current;
          const scale = start.scale * (spread / Math.max(1, gesture.current.spread));
          // Whatever is under the fingers stays under the fingers.
          const next = clampTransform(
            {
              scale,
              x: focus.x - ((focus.x - start.x) / start.scale) * scale,
              y: focus.y - ((focus.y - start.y) / start.scale) * scale,
            },
            img,
            fr,
          );
          live.current = { ...live.current, transform: next };
          setTransform(next);
          return;
        }

        if (!gesture.current) {
          gesture.current = { spread: 0, start: now, focus: { x: 0, y: 0 } };
        }
        const { start } = gesture.current;
        const next = clampTransform(
          { scale: start.scale, x: start.x + state.dx, y: start.y + state.dy },
          img,
          fr,
        );
        live.current = { ...live.current, transform: next };
        setTransform(next);
      },
      onPanResponderRelease: () => {
        gesture.current = null;
      },
      onPanResponderTerminate: () => {
        gesture.current = null;
      },
    }),
  );
  /* eslint-enable react-hooks/refs */

  const onLayout = useCallback((e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setView({ w: width, h: height });
  }, []);

  async function save() {
    if (!image || !frame) return onDone(uri);
    const rect = cropRect(current, image, frame);
    // Nothing moved: send the original rather than spend a JPEG generation saying so.
    if (isWholeImage(rect, image)) return onDone(uri);

    setWorking(true);
    try {
      onDone(await manipulate(uri, rect));
    } catch {
      // A crop that will not render is not worth losing the photo over.
      onDone(uri);
    } finally {
      setWorking(false);
    }
  }

  const shown = image ? { w: image.w * current.scale, h: image.h * current.scale } : null;

  // Edge to edge, like the rest of the app — Expo has drawn this way since SDK 54 and
  // Android 15 enforces it — so this screen pays its own insets. A Modal sits outside
  // `Screen`, which is what pays them everywhere else, and without the two paddings
  // below the ratio chips and buttons run underneath the back/home/recents bar. Seen
  // on the device: the navigation bar was transparent with the controls behind it.

  return (
    <Modal
      visible
      animationType="slide"
      onRequestClose={onCancel}
      statusBarTranslucent
      navigationBarTranslucent
    >
      <View style={[styles.root, { backgroundColor: colors.background }]}>
        <View
          style={[styles.stage, { paddingTop: insets.top }]}
          onLayout={onLayout}
          {...pan.panHandlers}
        >
          {image && shown ? (
            <Image
              source={{ uri }}
              style={{
                position: 'absolute',
                left: current.x,
                top: current.y,
                width: shown.w,
                height: shown.h,
              }}
              resizeMode="cover"
            />
          ) : null}

          {/* Four bands rather than one overlay with a hole: React Native has no
              cut-out, and four plain views need no masking and no extra library. */}
          {frame && view ? (
            <>
              <View style={[styles.veil, { top: 0, left: 0, right: 0, height: frame.y }]} />
              <View
                style={[
                  styles.veil,
                  { top: frame.y + frame.h, left: 0, right: 0, bottom: 0 },
                ]}
              />
              <View
                style={[styles.veil, { top: frame.y, left: 0, width: frame.x, height: frame.h }]}
              />
              <View
                style={[
                  styles.veil,
                  { top: frame.y, left: frame.x + frame.w, right: 0, height: frame.h },
                ]}
              />
              <View
                pointerEvents="none"
                style={[
                  styles.frame,
                  { top: frame.y, left: frame.x, width: frame.w, height: frame.h },
                ]}
              />
            </>
          ) : null}
        </View>

        <View
          style={[
            styles.controls,
            { backgroundColor: colors.surface, paddingBottom: space.md + insets.bottom },
          ]}
        >
          <Text style={[type.caption, styles.hint, { color: colors.textSecondary }]}>
            {t('photo.cropHint')}
          </Text>

          <View style={styles.ratios}>
            {RATIOS.map((r) => {
              const on = aspect === r.value;
              return (
                <Pressable
                  key={r.key}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                  onPress={() => setAspect(r.value)}
                  style={[
                    styles.ratio,
                    {
                      borderColor: on ? colors.primary : colors.border,
                      backgroundColor: on ? colors.primary : colors.surface,
                    },
                  ]}
                >
                  <Text
                    style={[type.caption, { color: on ? colors.onPrimary : colors.text }]}
                  >
                    {t(`photo.ratio.${r.key}`)}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.actions}>
            <View style={styles.action}>
              <Button label={t('common.cancel')} variant="secondary" onPress={onCancel} />
            </View>
            <View style={styles.action}>
              <Button
                label={t('photo.usePhoto')}
                loading={working}
                leading={<Icon name="check" size={20} color={colors.onPrimary} />}
                onPress={() => void save()}
              />
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  stage: { flex: 1, overflow: 'hidden' },
  // Not pure black: on an OLED handset a black veil against a dark photo makes the
  // frame vanish, and the frame is the only thing explaining the screen.
  veil: { position: 'absolute', backgroundColor: 'rgba(0,0,0,0.55)' },
  frame: { position: 'absolute', borderWidth: 2, borderColor: '#FFFFFF', borderRadius: 2 },
  controls: { padding: space.md, gap: space.sm },
  hint: { textAlign: 'center' },
  ratios: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs, justifyContent: 'center' },
  // 44pt floor (spec 08.6), like every other control in the app.
  ratio: {
    minHeight: 44,
    paddingHorizontal: space.md,
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: radius.pill,
  },
  actions: { flexDirection: 'row', gap: space.sm },
  action: { flex: 1 },
});
