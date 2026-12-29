import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import { useTranslation } from '@/i18n';
import { Card } from '@/components/card';
import { Icon, type IconName } from '@/components/icon';
import { ListRow } from '@/components/list-row';
import { Screen } from '@/components/screen';
import { space, type } from '@/theme/tokens';
import { useColors } from '@/theme/use-scheme';

/**
 * The village, in one place (spec 03.2, 03.3, 03.5).
 *
 * This replaced Services, which was a whole fifth of the tab bar carrying one link to
 * the helplines — and a tab is the most expensive piece of space in the app, because
 * every villager sees all five of them on every screen for ever.
 *
 * What is here was already built and already reachable; it was just reachable only
 * through a grid on Home, which means through a scroll, which means not at all for
 * anyone who opens the app to do one thing. The design's own bar reads
 * `home · community · assistant · profile`, so Community is the name it was given
 * before any of this was written.
 *
 * The helplines keep the first row and the danger colour. They were the whole of the
 * tab they came from, they are the one thing here somebody might need in a hurry, and
 * burying them to make room for the gallery would be a poor trade.
 */

type Entry = {
  key: string;
  icon: IconName;
  href: string;
  urgent?: boolean;
};

const ENTRIES: Entry[] = [
  { key: 'helplines', icon: 'phone', href: '/helplines', urgent: true },
  { key: 'notices', icon: 'bell', href: '/notices' },
  { key: 'directory', icon: 'people', href: '/directory' },
  { key: 'places', icon: 'pin', href: '/places' },
  { key: 'gallery', icon: 'image', href: '/gallery' },
];

export default function CommunityScreen() {
  const { t } = useTranslation();
  const colors = useColors();
  const router = useRouter();

  return (
    <Screen>
      <Text style={[type.display, { color: colors.text }]}>{t('tabs.community')}</Text>
      <Text style={[type.bodySmall, { color: colors.textSecondary }]}>
        {t('community.intro')}
      </Text>

      <Card>
        {ENTRIES.map((entry) => (
          <ListRow
            key={entry.key}
            title={t(`community.${entry.key}.title`)}
            subtitle={t(`community.${entry.key}.hint`)}
            subtitleLines={2}
            leading={
              <View
                style={[
                  styles.badge,
                  { backgroundColor: colors.surfaceAlt },
                ]}
              >
                {/* The glyph carries the urgency, not the badge behind it: `danger` on
                    `surfaceAlt` clears the contrast floor in both themes, where a
                    tinted badge would need its own pair checked. Colour is never the
                    only signal (spec 08.1) — the row says "Emergency numbers" too. */}
                <Icon
                  name={entry.icon}
                  size={20}
                  color={entry.urgent ? colors.danger : colors.primary}
                />
              </View>
            }
            drills
            onPress={() => router.push(entry.href as never)}
          />
        ))}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  badge: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginEnd: space.xs,
  },
});
