import { useState } from 'react';
import { Pressable, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';

import { useTranslation } from '@/i18n';
import { Icon } from '@/components/icon';
import { seatTakeable, type TripSeat, type VehicleType } from '@/api/rides';
import { bodyOf, columnsIn, layoutFor, type SeatFacing, type Slot } from '@/lib/seat-layout';
import { VehicleBody, noseRoomFor } from '@/components/vehicle-body';
import { useNow } from '@/lib/use-now';
import { fontFamily, space, type } from '@/theme/tokens';
import { useColors } from '@/theme/use-scheme';

/**
 * The seat map (spec 04.2, "the centrepiece") — the inside of the vehicle, seen from
 * above.
 *
 * Two goes at this. The first was a wrapping grid of squares, which read as a form. The
 * second added a body outline and was called a keyboard, which was fair: evenly spaced
 * rounded squares in straight rows *is* a keypad, whatever is drawn around it. What was
 * missing was not more chrome but the two things that make a plan read as a vehicle —
 * **seats that look like seats** and **a body that is not a rectangle**.
 *
 * So each seat has a backrest, the cab is separated from the cabin by the bulkhead the
 * windscreen implies, and the driver sits front-right, because India drives on the left.
 *
 * Three goes, in the end. The body was one outline used for every vehicle, which drew an
 * Omni with a bonnet it does not have; `VehicleBody` now draws a car, a van or a bus,
 * and that is a separate question from the seating plan — an Omni seats like a car and
 * is shaped like a van. Wheels were tried and taken out again: four dark bars down the
 * sides read as scroll handles rather than tyres, and with each vehicle finally having
 * its own nose the outline no longer needed the help.
 *
 * **The plan comes from the vehicle, not from the sale.** An Innova is a seven-seat
 * Innova whether four seats are for sale or seven. Seats the vehicle has but this trip
 * is not selling are drawn in place, dimmed and marked — leaving them out drew a
 * different car, which is what made a four-seat sale look like a four-seat vehicle.
 *
 * State is unchanged and still the server's: colour never carries meaning alone (spec
 * 08.1), and an expired hold renders as free exactly as the server treats it, from a
 * ticking clock so a seat frees up on screen without waiting for a refetch.
 */

export function SeatMap({
  seats,
  vehicleType,
  vehicleSeats,
  me,
  selected,
  onToggle,
  disabled = false,
}: {
  /** The seats actually on sale, from the server. */
  seats: TripSeat[];
  vehicleType: VehicleType;
  /** How many seats the vehicle has, which is what the plan is drawn from. */
  vehicleSeats: number;
  me: string | null;
  selected: number[];
  onToggle: (seatNo: number) => void;
  disabled?: boolean;
}) {
  const { t } = useTranslation();
  const colors = useColors();
  const now = useNow();

  const byNumber = new Map(seats.map((s) => [s.seat_no, s]));
  // Never fewer than the seats on sale, in case a vehicle's capacity was edited down
  // after a trip was posted on it.
  const capacity = Math.max(vehicleSeats, seats.length);
  const rows = layoutFor(vehicleType, capacity);
  const columns = columnsIn(rows);
  const body = bodyOf(vehicleType);

  // The outline is drawn in real pixels from the box the rows make, so one measure pass
  // is needed before it can appear. Drawing it in a stretched viewBox instead would
  // distort the nose and the stroke by however many rows the vehicle happens to have.
  const [box, setBox] = useState({ width: 0, height: 0 });
  const onBody = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (width !== box.width || height !== box.height) setBox({ width, height });
  };

  /**
   * The backrest, and which end of the seat it sits at.
   *
   * This is the whole signal for which way a seat faces, and it is the right one: from
   * above, a seat *is* its backrest. Rotating the glyph outright would turn the seat
   * number upside down, so the parts move and the number stays readable.
   */
  function Backrest({ colour, facing }: { colour: string; facing: SeatFacing }) {
    return (
      <View
        style={[
          styles.backrest,
          facing === 'backward' ? styles.backrestFlipped : styles.backrestTop,
          { backgroundColor: colour },
        ]}
      />
    );
  }

  function renderSlot(slot: Slot, key: string) {
    if (slot.kind === 'gap') return <View key={key} style={styles.slot} />;

    if (slot.kind === 'driver') {
      return (
        <View
          key={key}
          style={[
            styles.slot,
            styles.seatShape,
            styles.seatUpright,
            styles.driver,
            { backgroundColor: colors.surfaceAlt, borderColor: colors.border },
          ]}
          accessibilityLabel={t('rides.driverSeat')}
        >
          <Backrest colour={colors.border} facing="forward" />
          <Icon name="steering" size={20} color={colors.textSecondary} />
        </View>
      );
    }

    const seat = byNumber.get(slot.seatNo);

    // A seat the vehicle has that this trip is not selling.
    if (!seat) {
      return (
        <View
          key={key}
          accessibilityLabel={t('rides.seatNotForSale', { number: slot.seatNo })}
          style={[
            styles.slot,
            styles.seatShape,
            slot.facing === 'backward' ? styles.seatFlipped : styles.seatUpright,
            {
              backgroundColor: colors.surfaceAlt,
              borderColor: colors.borderSoft,
              borderStyle: 'dashed',
            },
          ]}
        >
          <Backrest colour={colors.borderSoft} facing={slot.facing} />
          <Icon name="close" size={13} color={colors.textFaint} />
        </View>
      );
    }

    const takeable = seatTakeable(seat, me, now);
    const isSelected = selected.includes(seat.seat_no);
    const mineHeld = seat.status === 'held' && seat.held_by === me;
    const booked = seat.status === 'booked' || seat.status === 'blocked';
    const contested = seat.status === 'held' && !mineHeld && !takeable;

    const background = isSelected
      ? colors.primary
      : booked || contested
        ? colors.surfaceAlt
        : colors.surface;

    const foreground = isSelected
      ? colors.onPrimary
      : booked || contested
        ? colors.textSecondary
        : colors.text;

    const glyph = isSelected ? 'check' : booked ? 'lock' : contested ? 'clock' : null;
    const stateKey = isSelected
      ? 'yours'
      : booked
        ? 'taken'
        : contested
          ? 'beingTaken'
          : 'free';

    const locked = disabled || (!takeable && !isSelected);

    return (
      <Pressable
        key={key}
        onPress={() => onToggle(seat.seat_no)}
        disabled={locked}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: isSelected, disabled: locked }}
        accessibilityLabel={t('rides.seatLabel', {
          number: seat.seat_no,
          position: t(`rides.seatPosition.${slot.position}`),
          state: t(`rides.seatState.${stateKey}`),
        })}
        // Appended rather than folded into `seatLabel`, so the four translated strings
        // that sentence is built from do not all need a new clause for a case only one
        // vehicle has.
        accessibilityHint={
          slot.facing === 'backward' ? t('rides.seatFacing.backward') : undefined
        }
        style={({ pressed }) => [
          styles.slot,
          styles.seatShape,
          slot.facing === 'backward' ? styles.seatFlipped : styles.seatUpright,
          {
            backgroundColor: background,
            borderColor: isSelected ? colors.primary : colors.border,
            opacity: pressed ? 0.8 : 1,
          },
        ]}
      >
        <Backrest colour={isSelected ? colors.onPrimary : colors.border} facing={slot.facing} />

        {slot.position === 'window' ? (
          <View
            style={[
              styles.windowMark,
              slot.facing === 'backward' ? styles.windowMarkFlipped : styles.windowMarkTop,
            ]}
          >
            <Icon name="window-seat" size={10} color={foreground} />
          </View>
        ) : null}

        <Text style={[type.bodySmall, styles.number, { color: foreground }]}>
          {seat.seat_no}
        </Text>
        {glyph ? <Icon name={glyph} size={12} color={foreground} /> : null}
      </Pressable>
    );
  }

  return (
    <View>
      <View style={styles.outer}>
        <View
          onLayout={onBody}
          style={[styles.body, { paddingTop: noseRoomFor(body, box.height || 300) }]}
        >
          <VehicleBody
            shape={body}
            width={box.width}
            height={box.height}
            stroke={colors.border}
            fill={colors.surfaceAlt}
          />

          {rows.map((row, r) => (
            <View key={`r-${r}`} style={styles.row}>
              {row.map((slot, c) => renderSlot(slot, `s-${r}-${c}`))}
              {Array.from({ length: columns - row.length }, (_, i) => (
                <View key={`pad-${r}-${i}`} style={styles.slot} />
              ))}
            </View>
          ))}
        </View>
      </View>

      <Text style={[type.caption, styles.caption, { color: colors.textSecondary }]}>
        {t(`rides.shape.${body}`)}
      </Text>

      {/* Said in words as well as drawn. A flipped backrest is the honest picture but a
          quiet one, and which way you ride is not a detail — facing backwards down the
          Zoji La is the difference between a journey and four hours of nausea. Rendered
          off the layout rather than off the vehicle type, so it cannot go on claiming
          this after the layout stops doing it. */}
      {rows.some((row) => row.some((s) => s.kind === 'seat' && s.facing === 'backward')) ? (
        <Text style={[type.caption, styles.caption, { color: colors.textSecondary }]}>
          {t('rides.facingNote')}
        </Text>
      ) : null}

      <View style={styles.legend}>
        {(['free', 'yours', 'beingTaken', 'taken'] as const).map((state) => (
          <View key={state} style={styles.legendItem}>
            {state === 'yours' ? (
              <Icon name="check" size={12} color={colors.primary} />
            ) : state === 'taken' ? (
              <Icon name="lock" size={12} color={colors.textSecondary} />
            ) : state === 'beingTaken' ? (
              <Icon name="clock" size={12} color={colors.textSecondary} />
            ) : (
              <View style={[styles.swatch, { borderColor: colors.border }]} />
            )}
            <Text style={[type.caption, { color: colors.textSecondary }]}>
              {t(`rides.seatState.${state}`)}
            </Text>
          </View>
        ))}
        <View style={styles.legendItem}>
          <Icon name="window-seat" size={12} color={colors.textSecondary} />
          <Text style={[type.caption, { color: colors.textSecondary }]}>
            {t('rides.seatPosition.window')}
          </Text>
        </View>
      </View>
    </View>
  );
}

const SLOT = 52;


const styles = StyleSheet.create({
  // No side padding any more: it was there to hold wheels, which were four dark bars
  // that read as scroll handles rather than tyres. The outline carries the vehicle on
  // its own now that each one has its own nose.
  outer: { alignSelf: 'center' },
  // No border or radius here any more: the outline is an SVG behind the rows, so that a
  // van can stop pretending to have a bonnet. `paddingTop` is set per body, because the
  // room the seats need to clear the glass is most of what separates the three.
  body: {
    alignItems: 'center',
    paddingHorizontal: space.sm,
    paddingBottom: space.md,
    gap: space.xs,
  },
  row: { flexDirection: 'row', gap: space.xs },
  slot: { width: SLOT, height: SLOT },
  seatShape: {
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Square-ish cushion, rounded shoulders: a seat, not a key. A seat facing backwards is
  // the same glyph turned over — shoulders at the bottom, cushion at the top — which is
  // what it looks like from above and the only honest way to draw it.
  seatUpright: {
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    borderBottomLeftRadius: 7,
    borderBottomRightRadius: 7,
    paddingTop: 7,
  },
  seatFlipped: {
    borderTopLeftRadius: 7,
    borderTopRightRadius: 7,
    borderBottomLeftRadius: 16,
    borderBottomRightRadius: 16,
    paddingBottom: 7,
  },
  driver: {},
  backrest: { position: 'absolute', width: '55%', height: 3, borderRadius: 2 },
  backrestTop: { top: 4 },
  backrestFlipped: { bottom: 4 },
  windowMark: { position: 'absolute', left: 4, opacity: 0.75 },
  windowMarkTop: { bottom: 3 },
  windowMarkFlipped: { top: 3 },
  number: { fontFamily: fontFamily.semibold, fontWeight: '600' },
  caption: { textAlign: 'center', paddingTop: space.xs },
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space.md,
    paddingTop: space.md,
  },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  swatch: { width: 12, height: 12, borderRadius: 3, borderWidth: 1 },
});
