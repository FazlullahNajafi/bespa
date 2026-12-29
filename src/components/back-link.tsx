import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text } from 'react-native';

import { useTranslation } from '@/i18n';
import { Icon } from '@/components/icon';
import { fontFamily, layout, space, type } from '@/theme/tokens';
import { useColors } from '@/theme/use-scheme';

/**
 * Back, for a screen pushed on top of the tabs.
 *
 * In the content rather than in a navigation header, which is why this exists at all:
 * `Screen` pays the status-bar inset itself, because Expo draws edge-to-edge from SDK 54
 * and Android 15 enforces it. A native header pays that inset too, and the two together
 * push the first heading a bar-height down the screen.
 *
 * Android's hardware back still works; this is for the thumb, and for the many users who
 * reach a screen without knowing the gesture.
 */
export function BackLink() {
  const { t } = useTranslation();
  const colors = useColors();
  const router = useRouter();

  return (
    <Pressable
      onPress={() => router.back()}
      accessibilityRole="button"
      accessibilityLabel={t('common.back')}
      hitSlop={space.sm}
      style={({ pressed }) => [styles.base, { opacity: pressed ? 0.6 : 1 }]}
    >
      {/* The mirroring lives in `Icon` now, for every pointing glyph. This component
          was flipping its own and was the only one that did — nine chevrons in lists
          went on pointing the English way in Urdu. */}
      <Icon name="back" size={18} color={colors.primary} />
      <Text style={[type.bodySmall, styles.label, { color: colors.primary }]}>
        {t('common.back')}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: space.xs,
    minHeight: layout.tap,
    paddingRight: space.sm,
  },
  label: { fontFamily: fontFamily.semibold, fontWeight: '600' },
});
