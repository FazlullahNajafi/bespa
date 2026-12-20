import { Pressable, StyleSheet, Text, View } from 'react-native';

import { radius, space, type } from '@/theme/tokens';
import { useColors } from '@/theme/use-scheme';

type Props = {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max: number;
  /** Announced to a screen reader in place of "−" and "+". */
  decreaseLabel: string;
  increaseLabel: string;
};

/**
 * A small whole number, set with two big buttons instead of a keyboard.
 *
 * Seats free and seats for sale are both numbers between zero and about six, chosen by
 * a driver with the engine running. Opening a keyboard to change a 4 to a 3 is the
 * difference between a board that stays current and one that does not — and a keyboard
 * also admits 0, 99 and an empty string, none of which a seat count can be.
 *
 * 64pt, well past the 44pt floor (spec 08.6): these are pressed repeatedly, in gloves.
 *
 * Shared rather than copied. Going live had this control and posting a trip had a
 * numeric text field for the same question, which is how two screens that should feel
 * identical stop feeling identical.
 */
export function CountStepper({
  value,
  onChange,
  min = 0,
  max,
  decreaseLabel,
  increaseLabel,
}: Props) {
  const colors = useColors();

  return (
    <View style={styles.row}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={decreaseLabel}
        accessibilityState={{ disabled: value <= min }}
        disabled={value <= min}
        onPress={() => onChange(Math.max(min, value - 1))}
        style={[
          styles.step,
          { borderColor: colors.border, backgroundColor: colors.surface },
          value <= min && styles.spent,
        ]}
      >
        <Text style={[type.display, { color: colors.primary }]}>−</Text>
      </Pressable>

      <Text style={[type.display, styles.count, { color: colors.text }]}>{value}</Text>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={increaseLabel}
        accessibilityState={{ disabled: value >= max }}
        disabled={value >= max}
        onPress={() => onChange(Math.min(max, value + 1))}
        style={[
          styles.step,
          { borderColor: colors.border, backgroundColor: colors.surface },
          value >= max && styles.spent,
        ]}
      >
        <Text style={[type.display, { color: colors.primary }]}>+</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  step: {
    width: 64,
    height: 64,
    borderRadius: radius.card,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Dimmed rather than hidden: a control that disappears at the end of its range
  // moves everything beside it, and the pair stops reading as a pair.
  spent: { opacity: 0.4 },
  count: { minWidth: 48, textAlign: 'center' },
});
