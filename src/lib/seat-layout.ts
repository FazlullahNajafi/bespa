import type { VehicleType } from '@/api/rides';

/**
 * Where each seat physically sits, so the seat map looks like the inside of the vehicle
 * rather than a row of numbered boxes (spec 04.2: the seat map is the module's
 * centrepiece).
 *
 * **This is presentation, derived deterministically — it is not in the database.** The
 * server owns which seat numbers exist and who holds them; where seat 4 sits is a
 * function of the vehicle type and the seat count, computed identically on every phone.
 * Storing it would mean a column that can disagree with the vehicle it describes, and a
 * migration every time a layout is corrected.
 *
 * **The driver sits front-right.** India drives on the left, so the steering wheel is on
 * the right, and a top-down plan with the driver on the left is a picture of a car from
 * somewhere else. Small, and exactly the sort of detail that decides whether a drawing
 * reads as "my vehicle" or as a diagram.
 *
 * Seat 1 is the front passenger seat — the one people ask for by name — then rows fill
 * left to right from the front. That matches how a driver counts his vehicle out loud.
 *
 * **The plan is drawn from the vehicle, not from the sale.** An Innova with seven seats
 * is an Innova whether the driver is selling seven of them or four, and drawing a
 * four-seat car for a four-seat sale drew a vehicle that does not exist. So the caller
 * passes the vehicle's capacity; seat numbers above the number on sale come back as
 * `held` slots, which the map renders as "not for sale" rather than leaving a hole.
 */

export type SeatPosition = 'window' | 'middle' | 'aisle';

/**
 * Which way a seat points.
 *
 * Almost always forward, and in an Omni the middle bench is turned round to face the
 * back one, so six passengers travel looking at each other. Confirmed 2026-12-17 as how
 * Kargil runs that vehicle — and only that vehicle: an Eeco is the same size and does
 * not do it, so this is a fact about local practice rather than about vans.
 *
 * It belongs on screen because it decides whether a seat is one you want. Facing
 * backwards over a mountain road is the difference between a journey and four hours of
 * nausea, and it is the first thing anyone asks about before they pick.
 */
export type SeatFacing = 'forward' | 'backward';

export type Slot =
  | { kind: 'seat'; seatNo: number; position: SeatPosition; facing: SeatFacing }
  | { kind: 'driver' }
  /** The gangway. Rendered as empty space, not as a seat. */
  | { kind: 'gap' };

/** A seat the vehicle has but this trip is not selling. */
export function isForSale(slot: Slot, seatsOnSale: number): boolean {
  return slot.kind === 'seat' && slot.seatNo <= seatsOnSale;
}

export type VehicleShape = 'car' | 'van' | 'bus';

export type VehicleBodyShape = 'car' | 'van' | 'bus';

/**
 * What the vehicle looks like from above — which is **not** the same question as how its
 * seats are arranged, and conflating the two drew two vehicles wrong.
 *
 * An Omni seats three across with no gangway, exactly like a Xylo, so its *plan* is the
 * car plan. But an Omni is a van: cab-over, the driver sitting on the front axle with
 * the windscreen at his knees and no bonnet at all. Drawing it with a saloon's long nose
 * puts a metre of imaginary engine in front of a man who is in fact the front of the
 * vehicle. A Tempo Traveller is a van twice over — van body, van plan.
 *
 * So `bodyOf` answers the outline and `shapeOf` answers the seating, and the two
 * disagree about the Omni and the Eeco on purpose.
 */
export function bodyOf(type: VehicleType): VehicleBodyShape {
  switch (type) {
    case 'omni':
    case 'eeco':
    case 'tempo_traveller':
      return 'van';
    case 'bus_large':
    case 'bus_small':
      return 'bus';
    // A Xylo, an Innova, and anything a driver could only describe as "other" — which is
    // far likelier to be a car than a coach.
    default:
      return 'car';
  }
}

/**
 * Three real plans, not eight.
 *
 * A Xylo and an Innova have the same plan; so do an Omni and an Eeco. What changes the
 * drawing is how many seats are across and whether there is a gangway — which is the
 * difference between a car, a Tempo Traveller and a bus. The *body* is a separate
 * question: see `bodyOf`.
 */
export function shapeOf(type: VehicleType): VehicleShape {
  switch (type) {
    case 'tempo_traveller':
      return 'van';
    case 'bus_large':
    case 'bus_small':
      return 'bus';
    default:
      return 'car';
  }
}

/** Seats across the back rows, and whether a gangway splits them. */
const PLAN: Record<VehicleShape, { perRow: number; aisleAfter: number | null }> = {
  // Three across, no gangway — you climb over.
  car: { perRow: 3, aisleAfter: null },
  // Two, gangway, one. The Tempo Traveller plan every operator in Ladakh runs.
  van: { perRow: 3, aisleAfter: 2 },
  // Two, gangway, two.
  bus: { perRow: 4, aisleAfter: 2 },
};

function positionIn(index: number, perRow: number, aisleAfter: number | null): SeatPosition {
  const first = index === 0;
  const last = index === perRow - 1;
  if (first || last) return 'window';
  if (aisleAfter !== null && (index === aisleAfter - 1 || index === aisleAfter)) {
    return 'aisle';
  }
  return 'middle';
}

/**
 * The vehicle as rows of slots.
 *
 * The first row is always the cab: the front passenger seat and the driver, with the
 * space between them left empty so the two do not read as a pair of bookable seats.
 */
export function layoutFor(type: VehicleType, seats: number): Slot[][] {
  const shape = shapeOf(type);
  const { perRow, aisleAfter } = PLAN[shape];

  // The Omni's middle bench is turned round to face the back one. Named rather than
  // derived: it is not a consequence of the vehicle being a van — an Eeco is the same
  // size and runs everything forward — so there is nothing to infer it from.
  const facesBackward = (rowIndex: number) => type === 'omni' && rowIndex === 1;

  const rows: Slot[][] = [];
  let next = 1;

  // The cab. Seat 1 rides up front beside the driver; on a bus there is no such seat,
  // because the space beside a bus driver is a door and a fare box.
  if (shape === 'bus') {
    rows.push([{ kind: 'gap' }, { kind: 'gap' }, { kind: 'gap' }, { kind: 'driver' }]);
  } else {
    rows.push([
      // The front passenger always faces forward, whatever the bench behind him does.
      { kind: 'seat', seatNo: next++, position: 'window', facing: 'forward' },
      { kind: 'gap' },
      { kind: 'driver' },
    ]);
  }

  while (next <= seats) {
    const row: Slot[] = [];
    const facing: SeatFacing = facesBackward(rows.length) ? 'backward' : 'forward';
    for (let i = 0; i < perRow; i += 1) {
      if (aisleAfter !== null && i === aisleAfter) row.push({ kind: 'gap' });
      if (next > seats) {
        // A half-empty back row is drawn as empty space rather than silently narrowed,
        // so the vehicle keeps its shape and the gap reads as "no seat here".
        row.push({ kind: 'gap' });
      } else {
        row.push({
          kind: 'seat',
          seatNo: next++,
          position: positionIn(i, perRow, aisleAfter),
          facing,
        });
      }
    }
    rows.push(row);
  }

  return rows;
}

/** How wide the widest row is, so every row can be drawn to the same width. */
export function columnsIn(rows: Slot[][]): number {
  return rows.reduce((max, row) => Math.max(max, row.length), 0);
}
