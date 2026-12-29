import { StyleSheet, Text, View } from 'react-native';

import { useTranslation } from '@/i18n';
import { BackLink } from '@/components/back-link';
import { Card } from '@/components/card';
import { Icon, type IconName } from '@/components/icon';
import { ListRow } from '@/components/list-row';
import { Screen } from '@/components/screen';
import { THEME_CHOICES, useThemeChoice, type ThemeChoice } from '@/theme/theme-choice';
import { seasonOfYear } from '@/theme/season';
import {
  fontFamily,
  semantic,
  SEASONS_FORCING_DARK,
  space,
  type,
  type Scheme,
  type Season,
} from '@/theme/tokens';
import { useColors, useDeviceScheme, useScheme } from '@/theme/use-scheme';

/**
 * Six themes, one of them ticked (spec 03.6).
 *
 * This was three rows and then, in a card of its own, three switches for the seasons
 * and the two observances. The switches were the awkward half. Muharram is one month a
 * year and Eid is six days, so for the rest of the year flipping either changed nothing
 * a reader could see — and a switch whose effect is invisible reads as a broken switch
 * rather than as one that is waiting. The order between them (an observance beats a
 * season, Muharram beats Eid) had to be written down because nobody could infer it from
 * the screen.
 *
 * One list answers all of it. A tick either is the theme or is not, every row carries
 * the colours it would draw, and choosing Muharram in March shows you Muharram in
 * March, which no arrangement of switches could do.
 *
 * **`system` is first and is the default**, because it is right more often than a fixed
 * choice: Android already flips at dusk if its owner asked it to, and these screens are
 * read outdoors in snow glare. The override is for what the OS cannot say — a handset
 * shared between two people with different eyes.
 *
 * **Only `system` says what it resolved to**, and it reports the DEVICE rather than the
 * app's own output. Reading the resolved scheme there made the row answer with its own
 * effect, so choosing Dark made it claim the phone was dark.
 */

const ICON_OF: Record<ThemeChoice, IconName> = {
  system: 'settings',
  light: 'sun',
  dark: 'moon',
  seasonal: 'mountain',
  // A black flag, which is what Muharram looks like in Kargil — alams on every roof and
  // at every chowk. Filled, not outlined: an outline reads as "report this" or a golf
  // pin, and an alam is solid cloth. A heart was borrowed from the word "observance".
  muharram: 'flag-filled',
  eid: 'spark',
};

/**
 * The palette each row previews.
 *
 * `seasonal` previews whatever the calendar says today, because that is what choosing
 * it would actually give you — showing all three would be truthful about the setting
 * and useless about the screen.
 */
function seasonForPreview(choice: ThemeChoice, now: Date): Season {
  if (choice === 'muharram') return 'muharram';
  if (choice === 'eid') return 'eid';
  if (choice === 'seasonal') return seasonOfYear(now.getMonth());
  return 'base';
}

/**
 * Four chips of the palette a row would draw: background, surface, primary, accent.
 *
 * Bordered rather than bare. Winter's light background is #EDF1F6 against a #FAF7F2
 * card, which on a sunlit screen at 3,000 m is no edge at all, and a swatch nobody can
 * see is worse than none because it claims to be showing something.
 *
 * A season that forces dark is drawn dark whatever the reader has chosen. Drawn in the
 * current scheme instead, Muharram came out cream, navy and terracotta on a light phone
 * — directly under a line reading "the whole month in black, with green and red".
 */
/**
 * The scheme a row would draw in, which is NOT the one on screen.
 *
 * Drawn in the current scheme, every row previewed the same three colours until the
 * season changed — so Dark showed cream, navy and apricot on a light phone, which is
 * precisely the palette choosing it would replace. A preview that shows the thing you
 * are leaving is worse than no preview, because it is confidently wrong.
 *
 * `seasonal` and `eid` genuinely do not decide light from dark, so they keep what the
 * reader has. Muharram does, and overrules everyone.
 */
function schemeForPreview(choice: ThemeChoice, device: Scheme, current: Scheme): Scheme {
  if (choice === 'light') return 'light';
  if (choice === 'dark') return 'dark';
  if (choice === 'system') return device;
  return current;
}

function Swatch({ season, scheme }: { season: Season; scheme: Scheme }) {
  const c = semantic(SEASONS_FORCING_DARK.includes(season) ? 'dark' : scheme, season);
  return (
    <View style={styles.swatch} aria-hidden>
      {[c.background, c.surfaceAlt, c.primary, c.accent].map((hex, i) => (
        <View key={i} style={[styles.chip, { backgroundColor: hex }]} />
      ))}
    </View>
  );
}

export default function ThemeScreen() {
  const { t } = useTranslation();
  const colors = useColors();
  const deviceScheme = useDeviceScheme();
  const scheme = useScheme();
  const { choice, setChoice, open } = useThemeChoice();
  const now = new Date();

  return (
    <Screen>
      <BackLink />

      <Text style={[type.display, { color: colors.text }]}>{t('theme.title')}</Text>
      <Text style={[type.bodySmall, { color: colors.textSecondary }]}>{t('theme.intro')}</Text>

      <Card>
        {THEME_CHOICES.map((option) => {
          // Muharram and Eid are only offered while they are being kept. Out of season
          // the row stays — removed, it would read as a theme that had been taken away,
          // and nothing on the screen would say it was coming back — but it cannot be
          // chosen, and it says when it returns instead of what it looks like.
          const observance = option === 'muharram' || option === 'eid';
          const closed = observance && !open[option];

          return (
          <ListRow
            key={option}
            title={t(`theme.options.${option}`)}
            // Only `system` is ambiguous about light and dark, so only `system` spells
            // it out. The rest say what they are for instead.
            subtitle={
              closed
                ? t(`theme.closed.${option}`)
                : option === 'system'
                  ? t('theme.following', { scheme: t(`theme.options.${deviceScheme}`) })
                  : t(`theme.hints.${option}`)
            }
            leading={<Icon name={ICON_OF[option]} size={20} color={colors.primary} />}
            subtitleLines={2}
            trailing={
              <Swatch
                season={seasonForPreview(option, now)}
                scheme={schemeForPreview(option, deviceScheme, scheme)}
              />
            }
            // Ticked even while shut. It IS the choice — dormant, not discarded — and
            // dropping the tick left the whole list unticked with nothing to say which
            // theme was picked or why the app looked ordinary. The subtitle carries the
            // "why"; the tick carries the "what".
            selected={option === choice}
            // No handler is what disables it: `ListRow` already refuses to press and
            // drops its button role, so a screen reader stops offering it too.
            onPress={closed ? undefined : () => setChoice(option)}
          />
          );
        })}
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
  swatch: {
    flexDirection: 'row',
    // 4, not radius.card's 12: on a strip this short a 12 radius eats the chips.
    borderRadius: 4,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    // Mid grey reads against both themes, which no token can promise across six
    // palettes in two schemes.
    borderColor: '#8A8A8A',
  },
  chip: { width: 12, height: 18 },
});
