/**
 * The arithmetic behind the crop screen, kept apart from it.
 *
 * The component is gestures and `Animated`, which jest cannot meaningfully exercise.
 * Everything here is pure, and it is the part that goes wrong quietly: an off-by-one in
 * the frame maths does not crash, it silently saves a photo cropped slightly wrong, and
 * nobody notices until a licence number is missing half a digit.
 *
 * ## The model
 *
 * The frame does not move. The image moves behind it.
 *
 * That is the opposite of a crop tool that lets you drag the corners of a rectangle, and
 * it is much easier to use with a thumb: there is one thing to drag and it is the big
 * thing under your finger, rather than four handles the width of a fingernail. It also
 * makes the aspect ratio an explicit choice rather than something you arrive at by
 * accident, which matters when the thing being photographed is a driving licence.
 */

export type Size = { w: number; h: number };
export type Rect = { x: number; y: number; w: number; h: number };

/**
 * Where the image sits in the viewport.
 *
 * `x`/`y` are the image's top-left corner in viewport coordinates, and `scale` multiplies
 * its natural size — so the pixel (px, py) of the original is drawn at
 * (x + px * scale, y + py * scale). Every function below is that one sentence rearranged.
 */
export type Transform = { x: number; y: number; scale: number };

/** The aspect ratios offered. `null` keeps the photo's own shape. */
export type Aspect = number | null;

/**
 * The crop window: centred in the viewport, as large as the ratio allows, with a margin
 * so there is always some image visible outside it. Without the margin the frame's edge
 * and the viewport's edge coincide and nothing on screen says the image continues.
 */
export function frameFor(view: Size, aspect: Aspect, image: Size, margin = 24): Rect {
  const ratio = aspect ?? (image.h > 0 ? image.w / image.h : 1);
  const maxW = Math.max(1, view.w - margin * 2);
  const maxH = Math.max(1, view.h - margin * 2);

  let w = maxW;
  let h = w / ratio;
  if (h > maxH) {
    h = maxH;
    w = h * ratio;
  }
  return { x: (view.w - w) / 2, y: (view.h - h) / 2, w, h };
}

/**
 * The smallest scale that still covers the frame.
 *
 * Below this the frame would include empty space, and the saved photo would have a
 * transparent or black strip down one side — which looks like a corrupt upload rather
 * than a choice anybody made.
 */
export function minScaleFor(image: Size, frame: Rect): number {
  if (image.w <= 0 || image.h <= 0) return 1;
  return Math.max(frame.w / image.w, frame.h / image.h);
}

/**
 * Pulls a transform back inside the rules: never smaller than covering, never panned so
 * far that the frame runs off the edge of the photo.
 *
 * Applied after every gesture rather than resisted during one, so a fast drag stops at
 * the edge instead of tearing free of it.
 */
export function clampTransform(t: Transform, image: Size, frame: Rect): Transform {
  const min = minScaleFor(image, frame);
  const scale = Math.max(min, Math.min(t.scale, min * 8));

  const shown = { w: image.w * scale, h: image.h * scale };
  // The left edge may not come right of the frame's left, and the right edge may not
  // come left of the frame's right. With `shown` >= frame (guaranteed by the scale
  // floor) that is a non-empty range.
  const x = Math.min(frame.x, Math.max(frame.x + frame.w - shown.w, t.x));
  const y = Math.min(frame.y, Math.max(frame.y + frame.h - shown.h, t.y));
  return { x, y, scale };
}

/**
 * The part of the original photo the frame is over, in its own pixels.
 *
 * Rounded and clipped to the image: `expo-image-manipulator` is given these numbers
 * directly, and a rect half a pixel outside the bitmap is an error on some Android
 * builds and a silently black edge on others.
 */
export function cropRect(
  t: Transform,
  image: Size,
  frame: Rect,
): { originX: number; originY: number; width: number; height: number } {
  const originX = Math.round((frame.x - t.x) / t.scale);
  const originY = Math.round((frame.y - t.y) / t.scale);
  const width = Math.round(frame.w / t.scale);
  const height = Math.round(frame.h / t.scale);

  const x = Math.min(Math.max(0, originX), Math.max(0, image.w - 1));
  const y = Math.min(Math.max(0, originY), Math.max(0, image.h - 1));
  return {
    originX: x,
    originY: y,
    width: Math.max(1, Math.min(width, image.w - x)),
    height: Math.max(1, Math.min(height, image.h - y)),
  };
}

/** The transform that shows as much of the photo as the frame can hold, centred. */
export function initialTransform(image: Size, frame: Rect): Transform {
  const scale = minScaleFor(image, frame);
  return clampTransform(
    {
      scale,
      x: frame.x + (frame.w - image.w * scale) / 2,
      y: frame.y + (frame.h - image.h * scale) / 2,
    },
    image,
    frame,
  );
}

/**
 * Whether the user actually cropped anything.
 *
 * An untouched photo should be uploaded untouched — re-encoding it costs a generation of
 * JPEG quality for no change at all. A pixel or two of rounding is not a crop.
 */
export function isWholeImage(
  rect: { originX: number; originY: number; width: number; height: number },
  image: Size,
): boolean {
  return (
    rect.originX <= 1 &&
    rect.originY <= 1 &&
    rect.width >= image.w - 2 &&
    rect.height >= image.h - 2
  );
}
