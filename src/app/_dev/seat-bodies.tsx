import { StyleSheet, Text, View } from 'react-native';

import { BackLink } from '@/components/back-link';
import { Screen } from '@/components/screen';
import { VehicleBody, noseRoomFor } from '@/components/vehicle-body';
import { bodyOf, shapeOf } from '@/lib/seat-layout';
import type { VehicleType } from '@/api/rides';
import { fontFamily, space, type } from '@/theme/tokens';
import { useColors } from '@/theme/use-scheme';

/**
 * The three vehicle outlines, side by side (`/_dev/seat-bodies`).
 *
 * A spike, like `image-spike`, and here for the same reason: three silhouettes that are
 * meant to be told apart at a glance cannot be reviewed one trip at a time. Seeing a car
 * and a van next to each other is the only way to know whether the difference actually
 * carries — the first body outline looked fine alone and turned out to be the same
 * drawing for everything.
 *
 * No seats and no trip: this draws outlines from the vehicle type and nothing else, so
 * it invents no data (spec 01.8 #4). The rows that sit inside are unchanged.
 */

const SAMPLES: { type: VehicleType; label: string; rows: number }[] = [
  { type: 'innova', label: 'Innova — car body, car plan', rows: 3 },
  { type: 'omni', label: 'Omni — van body, car plan', rows: 3 },
  { type: 'tempo_traveller', label: 'Tempo Traveller — van, van plan', rows: 5 },
  { type: 'bus_large', label: 'Bus', rows: 7 },
];

const ROW = 58;
const WIDTH = 190;

export default function SeatBodiesSpike() {
  const colors = useColors();

  return (
    <Screen>
      <BackLink />
      <Text style={[type.display, { color: colors.text }]}>Vehicle bodies</Text>
      <Text style={[type.bodySmall, { color: colors.textSecondary }]}>
        Outlines only. The nose is the difference that matters: a car has a bonnet in
        front of the driver, a van has the driver at the front.
      </Text>

      <View style={styles.grid}>
        {SAMPLES.map(({ type: vehicle, label, rows }) => {
          const body = bodyOf(vehicle);
          const height = rows * ROW + noseRoomFor(body, rows * ROW);

          return (
            <View key={vehicle} style={styles.item}>
              <View style={{ width: WIDTH, height }}>
                <VehicleBody
                  shape={body}
                  width={WIDTH}
                  height={height}
                  stroke={colors.border}
                  fill={colors.surfaceAlt}
                />
              </View>
              <Text style={[type.caption, styles.label, { color: colors.text }]}>{label}</Text>
              <Text style={[type.caption, { color: colors.textSecondary }]}>
                body {body} · plan {shapeOf(vehicle)}
              </Text>
            </View>
          );
        })}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.lg, paddingTop: space.md },
  item: { alignItems: 'center', gap: space.xs },
  label: { fontFamily: fontFamily.semibold, fontWeight: '600', paddingTop: space.xs },
});
