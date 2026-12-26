import { StyleSheet, Switch, Text, View } from 'react-native';

import { useTranslation } from '@/i18n';
import { BackLink } from '@/components/back-link';
import { Card } from '@/components/card';
import { Icon } from '@/components/icon';
import { ListRow } from '@/components/list-row';
import { Screen } from '@/components/screen';
import { SCHEME_CHOICES, useSchemeChoice, type SchemeChoice } from '@/theme/scheme-choice';
import { useSeasonChoice } from '@/theme/season-choice';
import type { SeasonPrefs } from '@/theme/season';
import { fontFamily, space, type } from '@/theme/tokens';
import { useColors, useDeviceScheme } from '@/theme/use-scheme';

/**
 * Choosing light, dark, or the phone's own setting (spec 03.6).
 *
 * **`system` is first and is the default**, because it is right far more often than a
 * fixed choice: Android already flips at dusk if the owner asked it to, and these
 * screens are read outdoors in snow glare where that matters. The override is for what
 * the OS cannot say — a handset shared between two people with different eyes, or an
 * Android old enough to have no dark mode to inherit.
 *
 * **The change is immediate and no restart is asked for**, which is the difference from
 * the language picker next door. Language resolves its faces once at import, so the type
 * scale cannot follow a switch; colour is read per render through `useColors`, so every
 * screen in the tree repaints the moment this writes.
 *
 * **The seasonal switches below are three, not one**, and the observances default to
 * off. The app covers four districts and Zanskar is largely Buddhist, so turning a
 * phone black for Muharram because the calendar says so would be the app deciding
 * what its owner observes. The seasons themselves assume nothing and are on.
 *
 * Each row says which scheme it would actually give you — `system` resolves to one of the
 * two and names it — because "System" alone tells a reader nothing about what they are
 * about to see, and the whole point of the screen is seeing it.
 */

const ICON_OF: Record<SchemeChoice, 'settings' | 'sun' | 'moon'> = {
  system: 'settings',
  light: 'sun',
  dark: 'moon',
};

export default function ThemeScreen() {
  const { t } = useTranslation();
  const colors = useColors();
  const deviceScheme = useDeviceScheme();
  const { choice, setChoice } = useSchemeChoice();
  const { prefs, setPrefs } = useSeasonChoice();

  const toggle = (key: keyof SeasonPrefs) => (next: boolean) =>
    setPrefs({ ...prefs, [key]: next });

  return (
    <Screen>
      <BackLink />

      <Text style={[type.display, { color: colors.text }]}>{t('theme.title')}</Text>
      <Text style={[type.bodySmall, { color: colors.textSecondary }]}>{t('theme.intro')}</Text>

      <Card>
        {SCHEME_CHOICES.map((option) => (
          <ListRow
            key={option}
            title={t(`theme.options.${option}`)}
            // Only `system` is ambiguous, so only `system` has to say what it resolved
            // to. Spelling it out under "Light" would be noise.
            //
            // This reports the DEVICE scheme, not the resolved one. With `useScheme()`
            // the row answered with its own effect: pick Dark and it read "Currently
            // Dark" on a phone set to light.
            subtitle={
              option === 'system'
                ? t('theme.following', { scheme: t(`theme.options.${deviceScheme}`) })
                : undefined
            }
            leading={<Icon name={ICON_OF[option]} size={20} color={colors.primary} />}
            selected={option === choice}
            onPress={() => setChoice(option)}
          />
        ))}
      </Card>

      <Text style={[type.bodySmall, styles.heading, { color: colors.text }]}>
        {t('theme.seasonal.title')}
      </Text>
      <Text style={[type.caption, { color: colors.textSecondary }]}>
        {t('theme.seasonal.intro')}
      </Text>

      <Card>
        {(['seasons', 'muharram', 'eid'] as const).map((key) => (
          <View key={key} style={styles.switchRow}>
            <View style={styles.grow}>
              <Text style={[type.bodySmall, styles.rowTitle, { color: colors.text }]}>
                {t(`theme.seasonal.${key}.title`)}
              </Text>
              <Text style={[type.caption, { color: colors.textSecondary }]}>
                {t(`theme.seasonal.${key}.hint`)}
              </Text>
            </View>
            <Switch
              value={prefs[key]}
              onValueChange={toggle(key)}
              accessibilityLabel={t(`theme.seasonal.${key}.title`)}
              trackColor={{ true: colors.primary, false: colors.border }}
            />
          </View>
        ))}
      </Card>

      <View style={styles.footnote}>
        <Icon name="sun" size={14} color={colors.textSecondary} />
        <Text style={[type.caption, styles.grow, { color: colors.textSecondary }]}>
          {t('theme.outdoors')}
        </Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  footnote: { flexDirection: 'row', alignItems: 'flex-start', gap: space.xs },
  grow: { flex: 1 },
  heading: { fontFamily: fontFamily.semibold, fontWeight: '600' },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingVertical: space.sm,
  },
  rowTitle: { fontFamily: fontFamily.semibold, fontWeight: '600' },
});
