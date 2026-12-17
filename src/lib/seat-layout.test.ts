import { bodyOf, columnsIn, layoutFor, shapeOf, type Slot } from './seat-layout';

/** The seat numbers in a row, in order, ignoring gaps and the driver. */
function seatsIn(row: Slot[]): number[] {
  return row.flatMap((slot) => (slot.kind === 'seat' ? [slot.seatNo] : []));
}

function positionOf(rows: Slot[][], seatNo: number): string | null {
  for (const row of rows) {
    for (const slot of row) {
      if (slot.kind === 'seat' && slot.seatNo === seatNo) return slot.position;
    }
  }
  return null;
}

describe('layoutFor', () => {
  it('puts the driver front-right, because India drives on the left', () => {
    const rows = layoutFor('xylo', 6);
    const cab = rows[0];
    // Last slot in the first row, not the first.
    expect(cab[cab.length - 1]).toEqual({ kind: 'driver' });
    expect(cab[0]).toMatchObject({ kind: 'seat', seatNo: 1 });
  });

  it('seats every number exactly once', () => {
    const rows = layoutFor('innova', 7);
    const all = rows.flatMap(seatsIn).sort((a, b) => a - b);
    expect(all).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it('marks the outside seats as window seats', () => {
    // "Is there a window seat?" is the passenger's question in spec 04.2, so this is
    // the assertion that keeps the answer true.
    const rows = layoutFor('xylo', 7);
    expect(positionOf(rows, 1)).toBe('window'); // front passenger
    expect(positionOf(rows, 2)).toBe('window'); // left of the middle row
    expect(positionOf(rows, 3)).toBe('middle');
    expect(positionOf(rows, 4)).toBe('window'); // right of the middle row
  });

  it('gives a Tempo Traveller a gangway with two seats and one across it', () => {
    const rows = layoutFor('tempo_traveller', 12);
    const body = rows[1];
    // two seats, gangway, one seat
    expect(body.map((s) => s.kind)).toEqual(['seat', 'seat', 'gap', 'seat']);
    expect(positionOf(rows, 2)).toBe('window');
    expect(positionOf(rows, 3)).toBe('aisle');
    expect(positionOf(rows, 4)).toBe('window');
  });

  it('gives a bus two and two, and no seat beside the driver', () => {
    const rows = layoutFor('bus_large', 8);
    expect(seatsIn(rows[0])).toEqual([]);
    expect(rows[0][rows[0].length - 1]).toEqual({ kind: 'driver' });
    expect(rows[1].map((s) => s.kind)).toEqual(['seat', 'seat', 'gap', 'seat', 'seat']);
  });

  it('pads a part-full back row instead of narrowing it', () => {
    // Five seats in a three-across car: the last row holds one seat and two gaps, so
    // the vehicle keeps its shape rather than tapering to a point.
    const rows = layoutFor('eeco', 5);
    const last = rows[rows.length - 1];
    expect(seatsIn(last)).toHaveLength(1);
    expect(last).toHaveLength(3);
  });

  it('never drops or invents a seat, whatever the count', () => {
    for (const seats of [1, 2, 3, 4, 5, 6, 7, 11, 12, 17, 20, 40]) {
      for (const type of ['xylo', 'tempo_traveller', 'bus_small'] as const) {
        const rows = layoutFor(type, seats);
        const all = rows.flatMap(seatsIn);
        expect(all).toHaveLength(seats);
        expect(new Set(all).size).toBe(seats);
      }
    }
  });

  it('keeps every row the same width, so the body is a rectangle', () => {
    const rows = layoutFor('tempo_traveller', 11);
    const width = columnsIn(rows);
    // The cab row is narrower by design; every body row matches.
    for (const row of rows.slice(1)) expect(row).toHaveLength(width);
  });
});

describe('shapeOf', () => {
  it('folds eight vehicle types into the three plans that actually differ', () => {
    expect(shapeOf('xylo')).toBe('car');
    expect(shapeOf('innova')).toBe('car');
    expect(shapeOf('omni')).toBe('car');
    expect(shapeOf('eeco')).toBe('car');
    expect(shapeOf('other')).toBe('car');
    expect(shapeOf('tempo_traveller')).toBe('van');
    expect(shapeOf('bus_small')).toBe('bus');
    expect(shapeOf('bus_large')).toBe('bus');
  });
});

describe('bodyOf', () => {
  it('draws a van as a van even where it seats like a car', () => {
    // The pair that matters. An Omni and an Eeco seat three across with no gangway, so
    // their *plan* is the car plan — and they are vans, cab-over, with the driver on the
    // front axle and no bonnet in front of him. Both answers are right at once, which is
    // why there are two functions.
    expect(shapeOf('omni')).toBe('car');
    expect(bodyOf('omni')).toBe('van');
    expect(shapeOf('eeco')).toBe('car');
    expect(bodyOf('eeco')).toBe('van');
  });

  it('agrees with the plan everywhere else', () => {
    for (const type of ['xylo', 'innova', 'other', 'tempo_traveller', 'bus_small', 'bus_large'] as const) {
      expect(bodyOf(type)).toBe(shapeOf(type));
    }
  });

  it('gives anything unrecognised a car body, not a coach', () => {
    // "Other" is what a driver picks when the list does not have his vehicle, and in
    // Kargil that is far more often a hatchback than a bus.
    expect(bodyOf('other')).toBe('car');
  });
});

describe('which way a seat faces', () => {
  /** The seats in a row that are turned round. */
  function backward(row: Slot[]): number[] {
    return row.flatMap((s) => (s.kind === 'seat' && s.facing === 'backward' ? [s.seatNo] : []));
  }

  it('turns the Omni middle bench round to face the one behind it', () => {
    const rows = layoutFor('omni', 7);
    expect(backward(rows[1])).toEqual([2, 3, 4]);
    // Which only means anything because the row behind still faces forward: the point
    // is six people looking at each other, not everybody facing the back door.
    expect(backward(rows[2])).toEqual([]);
  });

  it('leaves the front passenger alone', () => {
    // He sits beside the driver. Whatever the bench behind does, he faces the road.
    const rows = layoutFor('omni', 7);
    expect(backward(rows[0])).toEqual([]);
  });

  it('does it for the Omni and nothing else', () => {
    // Confirmed 2026-12-17: Kargil runs the Omni this way and does not run an Eeco this
    // way, though the two are the same size and the same shape. So it is a fact about
    // the vehicle, with nothing to derive it from — which is exactly why it is easy to
    // "tidy up" into `bodyOf` later and get wrong.
    for (const type of ['eeco', 'tempo_traveller', 'innova', 'xylo', 'bus_large', 'other'] as const) {
      const rows = layoutFor(type, 9);
      expect(rows.flatMap(backward)).toEqual([]);
    }
  });

  it('keeps a short Omni consistent when the back row is part empty', () => {
    const rows = layoutFor('omni', 5);
    expect(backward(rows[1])).toEqual([2, 3, 4]);
    expect(rows[2].filter((s) => s.kind === 'seat')).toHaveLength(1);
  });
});
