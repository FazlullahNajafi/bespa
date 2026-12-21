import {
  clampTransform,
  cropRect,
  frameFor,
  initialTransform,
  isWholeImage,
  minScaleFor,
} from './crop';

const view = { w: 360, h: 640 };
// A landscape photo off a cheap phone camera.
const photo = { w: 4000, h: 3000 };

describe('the crop frame', () => {
  it('keeps the photo shape when no ratio is asked for', () => {
    const f = frameFor(view, null, photo);
    expect(f.w / f.h).toBeCloseTo(4 / 3, 5);
  });

  it('is square when a square is asked for, and fits inside the view', () => {
    const f = frameFor(view, 1, photo);
    expect(f.w).toBeCloseTo(f.h, 5);
    expect(f.w).toBeLessThanOrEqual(view.w);
    expect(f.h).toBeLessThanOrEqual(view.h);
  });

  it('leaves a margin, so the image is visibly larger than the frame', () => {
    // Without it the frame's edge sits on the viewport's and nothing says the photo
    // continues past it — the user cannot tell there is anything to pan to.
    const f = frameFor(view, 1, photo, 24);
    expect(f.x).toBeGreaterThanOrEqual(24);
  });

  it('is centred', () => {
    const f = frameFor(view, 1, photo);
    expect(f.x + f.w / 2).toBeCloseTo(view.w / 2, 5);
    expect(f.y + f.h / 2).toBeCloseTo(view.h / 2, 5);
  });
});

describe('covering the frame', () => {
  const frame = frameFor(view, 1, photo);

  it('never lets the frame see past the edge of the photo', () => {
    // Zoomed right out and dragged hard into the corner.
    const t = clampTransform({ x: -99999, y: -99999, scale: 0.0001 }, photo, frame);
    expect(t.x + photo.w * t.scale).toBeGreaterThanOrEqual(frame.x + frame.w - 0.001);
    expect(t.y + photo.h * t.scale).toBeGreaterThanOrEqual(frame.y + frame.h - 0.001);
    expect(t.x).toBeLessThanOrEqual(frame.x + 0.001);
    expect(t.y).toBeLessThanOrEqual(frame.y + 0.001);
  });

  it('refuses to zoom out below covering', () => {
    const t = clampTransform({ x: 0, y: 0, scale: 0.000001 }, photo, frame);
    expect(t.scale).toBeCloseTo(minScaleFor(photo, frame), 10);
  });

  it('caps the zoom, so a thumbnail cannot be magnified into mush', () => {
    const min = minScaleFor(photo, frame);
    expect(clampTransform({ x: 0, y: 0, scale: 1e6 }, photo, frame).scale).toBeCloseTo(min * 8, 6);
  });
});

describe('the rectangle handed to the image manipulator', () => {
  it('is the whole photo when nothing has been moved and the shape matches', () => {
    const frame = frameFor(view, null, photo);
    const rect = cropRect(initialTransform(photo, frame), photo, frame);
    expect(isWholeImage(rect, photo)).toBe(true);
  });

  it('is a centred square of the short edge when a square is asked for', () => {
    const frame = frameFor(view, 1, photo);
    const rect = cropRect(initialTransform(photo, frame), photo, frame);
    // 3000 tall, so a square is 3000 wide, starting (4000-3000)/2 = 500 in.
    expect(rect.width).toBe(3000);
    expect(rect.height).toBe(3000);
    expect(rect.originX).toBe(500);
    expect(rect.originY).toBe(0);
    expect(isWholeImage(rect, photo)).toBe(false);
  });

  it('never runs outside the bitmap, whatever the transform', () => {
    // Half a pixel past the edge is an error on some Android builds and a black strip
    // on others, so this is clipped rather than trusted.
    const frame = frameFor(view, 1, photo);
    for (const t of [
      { x: 5000, y: 5000, scale: 0.05 },
      { x: -50000, y: -50000, scale: 0.05 },
      { x: 0, y: 0, scale: 0.0001 },
    ]) {
      const rect = cropRect(t, photo, frame);
      expect(rect.originX).toBeGreaterThanOrEqual(0);
      expect(rect.originY).toBeGreaterThanOrEqual(0);
      expect(rect.originX + rect.width).toBeLessThanOrEqual(photo.w);
      expect(rect.originY + rect.height).toBeLessThanOrEqual(photo.h);
      expect(rect.width).toBeGreaterThan(0);
      expect(rect.height).toBeGreaterThan(0);
    }
  });

  it('zooming in takes less of the photo, not more', () => {
    const frame = frameFor(view, 1, photo);
    const out = initialTransform(photo, frame);
    const inn = clampTransform({ ...out, scale: out.scale * 2 }, photo, frame);
    expect(cropRect(inn, photo, frame).width).toBeLessThan(cropRect(out, photo, frame).width);
  });

  it('survives a portrait photo as well as a landscape one', () => {
    const tall = { w: 3000, h: 4000 };
    const frame = frameFor(view, 1, tall);
    const rect = cropRect(initialTransform(tall, frame), tall, frame);
    expect(rect.width).toBe(3000);
    expect(rect.height).toBe(3000);
    expect(rect.originY).toBe(500);
  });
});
