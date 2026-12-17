import Svg, { Path } from 'react-native-svg';

import type { VehicleBodyShape } from '@/lib/seat-layout';

/**
 * The outline the seats sit inside, drawn per vehicle (spec 04.2).
 *
 * The seat map already had a body — one outline, used for everything, with a tapered
 * nose and a windscreen. It reads as a car, which is right for an Innova and wrong for
 * an Omni: the whole point of an Omni is that there *is* no bonnet. The driver sits over
 * the front axle with the windscreen at his knees, and a plan that draws him a metre
 * behind a long nose is drawing a different vehicle. The two photographs this came from
 * show exactly that contrast — a van in section, cab right at the front, against a
 * saloon from above with a quarter of its length in front of anybody.
 *
 * So three outlines rather than one, and the differences are the ones you would actually
 * notice from above:
 *
 * - **the nose**, which is most of it: a long curved bonnet on a car, a stub on a van,
 *   nothing at all on a bus;
 * - **the sides**, which taper on a car and run parallel on a van and a bus;
 * - **the corners**, soft on a car, squarer as the vehicle gets boxier.
 *
 * Drawn in real pixels from a measured box rather than in a viewBox that stretches: a
 * scaled viewBox would distort the nose radius and the stroke weight differently for a
 * four-row vehicle and a nine-row one, which is visible, and wrong in the direction that
 * makes a Tempo Traveller look like a limousine.
 */

/** How much room above the first row this body needs for its nose, as a fraction. */
const NOSE: Record<VehicleBodyShape, number> = {
  // A quarter of a saloon is in front of the windscreen.
  car: 0.3,
  // A van is cab-over: a stub for the bonnet line and the glass, and that is all.
  van: 0.12,
  // A bus has none. The windscreen is the front of the vehicle.
  bus: 0.07,
};

export function VehicleBody({
  shape,
  width,
  height,
  stroke,
  fill,
}: {
  shape: VehicleBodyShape;
  width: number;
  height: number;
  stroke: string;
  fill: string;
}) {
  if (width <= 0 || height <= 0) return null;

  const w = width;
  const h = height;

  // The nose is capped as well as proportional. Without the cap a nine-row Tempo
  // Traveller grows a bonnet longer than its cabin, because a fraction of a tall box is
  // a lot of pixels.
  const nose = Math.min(h * NOSE[shape], shape === 'car' ? 46 : 22);
  const tail = shape === 'car' ? w * 0.13 : shape === 'van' ? w * 0.1 : w * 0.05;

  // How far the sides pull in at the nose. A car narrows; a van and a bus do not.
  const waist = shape === 'car' ? w * 0.13 : 0;

  const outline =
    shape === 'car'
      ? // Up over a long curved bonnet, out to full width through the shoulder, then a
        // shallow tail. The shoulder is a curve and not a corner: drawn as a straight
        // step out to full width it put a visible notch where the bonnet met the cabin,
        // and the silhouette read as a tombstone rather than a car.
        `M ${waist},${nose}
         C ${waist},${nose * 0.3} ${w * 0.22},0 ${w / 2},0
         C ${w * 0.78},0 ${w - waist},${nose * 0.3} ${w - waist},${nose}
         C ${w - waist * 0.35},${nose * 1.2} ${w},${nose * 1.35} ${w},${nose * 1.75}
         L ${w},${h - tail * 1.5}
         C ${w},${h - tail * 0.3} ${w - tail * 0.45},${h} ${w - tail},${h}
         L ${tail},${h}
         C ${tail * 0.45},${h} 0,${h - tail * 0.3} 0,${h - tail * 1.5}
         L 0,${nose * 1.75}
         C 0,${nose * 1.35} ${waist * 0.35},${nose * 1.2} ${waist},${nose} Z`
      : // A box with its front corners rounded harder than its back ones. That one
        // asymmetry is the whole difference between a van and a crate.
        `M 0,${nose}
         Q 0,0 ${nose},0
         L ${w - nose},0
         Q ${w},0 ${w},${nose}
         L ${w},${h - tail}
         Q ${w},${h} ${w - tail},${h}
         L ${tail},${h}
         Q 0,${h} 0,${h - tail} Z`;

  // The glass. On a car it bows, set back behind the bonnet; on a van and a bus it is
  // flat and at the very front, because it is the front.
  const screen =
    shape === 'car'
      ? `M ${w * 0.15},${nose * 1.5} Q ${w / 2},${nose * 0.55} ${w * 0.85},${nose * 1.5}`
      : `M ${w * 0.08},${nose * 1.25} L ${w * 0.92},${nose * 1.25}`;

  return (
    <Svg width={w} height={h} style={{ position: 'absolute', left: 0, top: 0 }} aria-hidden>
      <Path d={outline} fill={fill} stroke={stroke} strokeWidth={2} strokeLinejoin="round" />
      <Path d={screen} fill="none" stroke={stroke} strokeWidth={2} strokeLinecap="round" />
      {/* A bus boards through a door rather than past the driver, and the notch is what
          says so — there is no front passenger seat to explain its absence otherwise. */}
      {shape === 'bus' ? (
        <Path
          d={`M 0,${nose * 2.2} L 0,${nose * 5}`}
          stroke={stroke}
          strokeWidth={4}
          strokeLinecap="round"
        />
      ) : null}
    </Svg>
  );
}

/** The room each body needs above its first row, so the seats clear the glass. */
export function noseRoomFor(shape: VehicleBodyShape, height: number): number {
  return Math.min(height * NOSE[shape], shape === 'car' ? 46 : 22) * 1.9;
}
