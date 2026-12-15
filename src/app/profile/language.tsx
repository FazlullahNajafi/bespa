import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import i18n, {
  LANGUAGE_NAMES,
  SCRIPT_OF,
  SUPPORTED,
  applyLanguage,
  useTranslation,
  type Language,
} from '@/i18n';
import { Banner } from '@/components/banner';
import { BackLink } from '@/components/back-link';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Icon } from '@/components/icon';
import { ListRow } from '@/components/list-row';
import { Screen } from '@/components/screen';
import { rememberLanguage, restart } from '@/lib/language';
import { space, type } from '@/theme/tokens';
import { useColors } from '@/theme/use-scheme';

/**
 * Choosing a language (spec 03.6, the row that had no screen).
 *
 * Until this existed, the only language anyone could reach was their phone's, which made
 * Purgi unreachable by anyone: no Android device reports `bft-Latn`, and the 129 strings
 * translated so far had nowhere to be seen. A translation nobody can select is not a
 * translation yet.
 *
 * **Each language says how much of it exists.** The bundles are deliberately partial —
 * i18next falls back per key, so a half-translated language is usable from its first
 * string — and a reader deserves to know before they switch that most of the app will
 * still be English. Hiding that would make the app look broken rather than unfinished.
 *
 * **Switching is immediate; laying out for it sometimes is not.** `applyLanguage` reports
 * whether `I18nManager` has to flip direction, which only takes effect on relaunch, and
 * the type scale resolves its faces and line heights once at import for the same reason.
 * So the strings change under the user's hand and the screen asks to be restarted when
 * the geometry cannot follow. Saying so plainly beats a half-mirrored screen the user has
 * to diagnose.
 */

/** How much of a bundle is filled, measured against English rather than assumed. */
function coverage(lang: Language): { done: number; total: number } {
  const flatten = (node: unknown): number =>
    node && typeof node === 'object'
      ? Object.values(node as Record<string, unknown>).reduce<number>(
          (count, value) => count + flatten(value),
          0,
        )
      : 1;

  const bundle = i18n.getResourceBundle('en', 'translation') as Record<string, unknown>;
  const mine = i18n.getResourceBundle(lang, 'translation') as Record<string, unknown> | undefined;

  return { done: mine ? flatten(mine) : 0, total: flatten(bundle) };
}

export default function LanguageScreen() {
  const { t } = useTranslation();
  const colors = useColors();

  const [active, setActive] = useState<Language>(i18n.language as Language);
  const [restartFor, setRestartFor] = useState<Language | null>(null);

  async function choose(lang: Language) {
    if (lang === active) return;

    const { needsRestart } = applyLanguage(lang);
    // Written down before anything else: a restart must not lose the choice that caused
    // it, or the app comes back in the old language and the user has learnt that the
    // picker does not work.
    await rememberLanguage(lang);

    setActive(lang);
    if (!needsRestart) {
      setRestartFor(null);
      return;
    }

    // The app can relaunch itself. Telling a villager to find the recents button and
    // swipe Bespa away is the fallback, not the plan — and it would be written half in a
    // language they have just switched to and half in English.
    setRestartFor(lang);
    const { ok } = await restart();
    if (ok) return;
  }

  return (
    <Screen>
      <BackLink />

      <Text style={[type.display, { color: colors.text }]}>{t('language.title')}</Text>
      <Text style={[type.bodySmall, { color: colors.textSecondary }]}>
        {t('language.intro')}
      </Text>

      {/* Shown after the switch, not before: the strings have already changed, and what
          is left undone is the direction and the metrics. */}
      {restartFor ? (
        <Banner
          message={`${t('language.restartBody')} ${t('language.restartHow')}`}
          tone="info"
          action={
            <Button
              label={t('language.restartNow')}
              variant="secondary"
              onPress={() => void restart()}
            />
          }
        />
      ) : null}

      <Card>
        {SUPPORTED.map((lang) => {
          const { done, total } = coverage(lang);
          const isActive = lang === active;

          const note =
            done >= total
              ? t('language.complete')
              : done === 0
                ? t('language.none')
                : t('language.progress', { done, total });

          return (
            <ListRow
              key={lang}
              title={LANGUAGE_NAMES[lang]}
              /**
               * Each name drawn in the face that language uses, so the slant on Purgi is
               * visible before you pick it rather than a surprise after. Only the Latin
               * pair differ today; Urdu and Tibetan name no family, which is what they
               * do everywhere else.
               */
              titleStyle={
                SCRIPT_OF[lang] === 'latin' && lang.startsWith('bft')
                  ? { fontFamily: 'DMSans-SemiBoldItalic' }
                  : undefined
              }
              subtitle={note}
              selected={isActive}
              // No leading glyph: `ListRow` already draws a tick on the selected row, and
              // two ticks on one row reads as two different things being true.
              onPress={() => void choose(lang)}
            />
          );
        })}
      </Card>

      <View style={styles.footnote}>
        <Icon name="user" size={14} color={colors.textSecondary} />
        <Text style={[type.caption, styles.grow, { color: colors.textSecondary }]}>
          {t('language.helpTranslate')}
        </Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  footnote: { flexDirection: 'row', alignItems: 'flex-start', gap: space.xs },
  grow: { flex: 1 },
});
