import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import { useTranslation } from '@/i18n';
import { BackLink } from '@/components/back-link';
import { Card } from '@/components/card';
import { Icon } from '@/components/icon';
import { ListRow } from '@/components/list-row';
import { Screen } from '@/components/screen';
import { SCHEME_CHOICES, useSchemeChoice, type SchemeChoice } from '@/theme/scheme-choice';
import { useSeason, useSeasonChoice } from '@/theme/season-choice';
import type { SeasonPrefs } from '@/theme/season';
import {
  fontFamily,
  semantic,
  SEASONS_FORCING_DARK,
  space,
  type,
  type Season,
} from '@/theme/tokens';
import { useColors, useDeviceScheme, useScheme } from '@/theme/use-scheme';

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
 *
 * **The seasonal half has to show its colours, for the same reason.** A switch whose
 * effect is invisible reads as a broken switch, and two of these three are invisible
 * most of the time: Eid is six days a year, Muharram one month, and a reader who turns
 * either on in, say, December sees nothing change. So each row carries a strip of the
 * palette it would draw — built with `semantic(scheme, season)`, which answers for a
 * season whether or not it is the one in force — and the heading names the season that
 * actually is. Without that line nothing on the screen distinguishes "switched on and
 * waiting for Ramadan" from "switched on and not working".
 */

const ICON_OF: Record<SchemeChoice, 'settings' | 'sun' | 'moon'> = {
  system: 'settings',
  light: 'sun',
  dark: 'moon',
};

/**
 * What each switch is previewing. `seasons` is three palettes rather than one, because
 * the switch turns on all three and showing only the current one would misreport what
 * it does in March.
 */
const PREVIEWS_OF: Record<keyof SeasonPrefs, readonly Season[]> = {
  seasons: ['winter', 'bloom', 'summer'],
  muharram: ['muharram'],
  eid: ['eid'],
};

/**
 * Four chips of a season's palette: background, surface, primary, accent.
 *
 * Bordered rather than bare. Winter's light background is #EDF1F6 against a #FAF7F2
 * card, which on a sunlit screen at 3,000 m is no edge at all — and a swatch nobody can
 * see is worse than none, because it claims to be showing something.
 */
function Swatch({
  season, scheme, label, on, onPress,
}: {
  season: Season; scheme: 'light' | 'dark'; label: string;
  on: boolean; onPress: () => void;
}) {
  // A season that forces dark is previewed dark whatever the reader has chosen. Drawn in
  // the current scheme instead, Muharram's strip came out cream, navy and terracotta on
  // a light phone — directly under a line that reads "the whole month in black, with
  // green and red". A preview that contradicts the sentence above it is worse than no
  // preview, and this was invisible until it was on a screen.
  const c = semantic(SEASONS_FORCING_DARK.includes(season) ? 'dark' : scheme, season);
  return (
    <Pressable
      onPress={onPress}
      style={[styles.swatch, on && styles.swatchOn]}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      accessibilityLabel={label}
      // 44pt is the floor everywhere else; a 14pt strip meets it through the padding
      // its row already has, and growing the strip itself would make four chips read
      // as four buttons.
      hitSlop={12}
    >
      {[c.background, c.surfaceAlt, c.primary, c.accent].map((hex, i) => (
        <View key={i} style={[styles.chip, { backgroundColor: hex }]} />
      ))}
    </Pressable>
  );
}

export default function ThemeScreen() {
  const { t } = useTranslation();
  const colors = useColors();
  const deviceScheme = useDeviceScheme();
  const { choice, setChoice } = useSchemeChoice();
  const { prefs, setPrefs, preview, setPreview } = useSeasonChoice();
  const season = useSeason();
  // The RESOLVED scheme, not the choice: a swatch has to be drawn in the light or dark
  // the reader is actually in, or winter's dark navy is previewed as its light blue.
  const scheme = useScheme();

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
      <Text style={[type.caption, styles.now, { color: colors.primary }]}>
        {t('theme.seasonal.now', { season: t(`theme.seasonal.names.${season}`) })}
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
              <View style={styles.swatches}>
                {PREVIEWS_OF[key].map((s) => (
                  <Swatch
                    key={s}
                    season={s}
                    scheme={scheme}
                    on={preview === s}
                    onPress={() => setPreview(preview === s ? null : s)}
                    label={t(
                      preview === s ? 'theme.seasonal.stopPreview' : 'theme.seasonal.tryIt',
                      { season: t(`theme.seasonal.names.${s}`) },
                    )}
                  />
                ))}
              </View>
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

      {preview && (
        <Pressable
          onPress={() => setPreview(null)}
          style={[styles.previewBar, { backgroundColor: colors.primary }]}
          accessibilityRole="button"
        >
          <Icon name="spark" size={16} color={colors.onPrimary} />
          <Text style={[type.caption, styles.grow, { color: colors.onPrimary }]}>
            {t('theme.seasonal.previewing', {
              season: t(`theme.seasonal.names.${preview}`),
            })}
          </Text>
        </Pressable>
      )}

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
  now: { fontFamily: fontFamily.semibold, fontWeight: '600', marginTop: space.xs },
  swatches: { flexDirection: 'row', gap: space.xs, marginTop: space.xs },
  swatch: {
    flexDirection: 'row',
    // 4, not radius.card's 12: on a strip 14pt tall a 12 radius eats the chips.
    borderRadius: 4,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    // Mid grey reads against both themes, which a token-based border cannot promise for
    // six different palettes.
    borderColor: '#8A8A8A',
  },
  chip: { width: 14, height: 14 },
  swatchOn: { borderColor: '#111', borderWidth: 2 },
  previewBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    paddingVertical: space.sm,
    paddingHorizontal: space.md,
    borderRadius: 999,
    minHeight: 44,
  },
});
