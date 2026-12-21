import { useEffect, useState } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';

import { useTranslation } from '@/i18n';
import { BackLink } from '@/components/back-link';
import { Banner } from '@/components/banner';
import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { OsmMap, canDrawMap } from '@/components/osm-map';
import { Screen } from '@/components/screen';
import { useLiveBoard } from '@/api/rides';
import { useSession } from '@/store/session';
import {
  HERE_METRES,
  formatDistance,
  mapsLink,
  metresBetween,
  type Point,
} from '@/lib/distance';
import { getFixIfAllowed } from '@/lib/location';
import { useNow } from '@/lib/use-now';
import { fontFamily, space, type } from '@/theme/tokens';
import { useColors } from '@/theme/use-scheme';

/**
 * Where the van is — the map half of spec 04.4's live board.
 *
 * It reads the board, not a query of its own. The board already refetches every twenty
 * seconds, so the pin moves on the same clock the seat counts do, and opening this
 * screen costs no extra request. It also means a van that drops off the board — the
 * driver tapped Departed, or the fix went stale — disappears from here too, and says so
 * rather than leaving a pin on a road the van left a quarter of an hour ago.
 *
 * The external-maps link stays, underneath. The map answers "where is it"; Directions
 * in somebody's own maps app answers "how do I get there", and this app is not going to
 * do turn-by-turn.
 */
export default function WhereIsTheVan() {
  const { t } = useTranslation();
  const colors = useColors();
  const now = useNow(30_000);
  const { id } = useLocalSearchParams<{ id: string }>();
  const session = useSession((s) => s.session);

  const board = useLiveBoard(Boolean(session));
  const ride = (board.data ?? []).find((r) => r.id === id) ?? null;

  // The reader's own position, asked for without a prompt: they have either already
  // allowed it or they have not, and a permission dialog the moment a map opens is
  // the kind of thing that teaches people to tap Deny.
  const [me, setMe] = useState<Point | null>(null);
  useEffect(() => {
    let alive = true;
    void getFixIfAllowed().then((fix) => {
      if (alive && fix.status === 'ok') setMe(fix.fix);
    });
    return () => {
      alive = false;
    };
  }, []);

  const van: Point | null =
    ride && ride.lat !== null && ride.lng !== null ? { lat: ride.lat, lon: ride.lng } : null;

  const away = (() => {
    if (!van || !me) return null;
    const metres = metresBetween(me, van);
    if (metres < HERE_METRES) return t('rides.board.here');
    const { value, unit } = formatDistance(metres);
    return t(unit === 'm' ? 'rides.board.awayM' : 'rides.board.awayKm', { value });
  })();

  const ago =
    ride?.located_at !== null && ride?.located_at !== undefined
      ? Math.max(0, Math.round((now - Date.parse(ride.located_at)) / 60000))
      : null;

  return (
    <Screen scroll={false}>
      <BackLink />

      {ride ? (
        <Text style={[type.display, { color: colors.text }]}>
          {ride.from_label} → {ride.to_label}
        </Text>
      ) : null}

      {!van ? (
        // Covers all three endings at once, and deliberately: the van departed, the
        // driver stopped sharing, or the last fix went stale. A reader standing at a
        // stand needs to know the pin is gone, not which of the three it was.
        <Banner message={t('rides.board.noPosition')} tone="info" />
      ) : (
        <>
          <View style={styles.meta}>
            <Icon name="clock" size={14} color={colors.textSecondary} />
            <Text style={[type.caption, { color: colors.textSecondary }]}>
              {ago !== null ? t('rides.board.fixAgo', { minutes: ago }) : ''}
              {away ? ` · ${away}` : ''}
              {ride?.accuracy_m != null && ride.accuracy_m >= 50
                ? ` · ${t('rides.board.roughly', { metres: Math.round(ride.accuracy_m) })}`
                : ''}
            </Text>
          </View>

          {/* An older binary has no WebView and never will — the map arrived with
              native code in 0.3.0. Rather than a blank rectangle, that build keeps
              exactly what it had before: the distance, and the button below that
              hands the coordinate to whatever maps app the phone has. */}
          {!canDrawMap() ? (
            <Banner message={t('rides.board.mapNeedsUpdate')} tone="info" />
          ) : (
          <View style={styles.map}>
            <OsmMap
              van={van}
              vanAccuracyM={ride?.accuracy_m ?? null}
              me={me}
              vanLabel={t('rides.board.vanPin')}
              meLabel={t('rides.board.youPin')}
              offlineMessage={t('rides.board.mapOffline')}
              surface={colors.surface}
              text={colors.text}
              primary={colors.primary}
              danger={colors.danger}
              border={colors.border}
            />
          </View>
          )}

          <View style={styles.key}>
            <View style={[styles.dot, { backgroundColor: colors.danger }]} />
            <Text style={[type.caption, { color: colors.textSecondary }]}>
              {t('rides.board.vanPin')}
            </Text>
            {me ? (
              <>
                <View style={[styles.dot, styles.second, { backgroundColor: colors.primary }]} />
                <Text style={[type.caption, { color: colors.textSecondary }]}>
                  {t('rides.board.youPin')}
                </Text>
              </>
            ) : null}
          </View>

          <Button
            label={t('rides.board.openInMaps')}
            variant="secondary"
            leading={<Icon name="pin" size={20} color={colors.primary} />}
            onPress={() =>
              void Linking.openURL(
                mapsLink(van, ride ? `${ride.from_label} → ${ride.to_label}` : undefined),
              )
            }
          />
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  meta: { flexDirection: 'row', alignItems: 'center', gap: space.xs, paddingTop: space.xs },
  // The map takes what is left. Without flex:1 a WebView collapses to nothing, which
  // reads as a map that failed to load rather than one that was never given any room.
  map: { flex: 1, paddingTop: space.sm, paddingBottom: space.sm },
  key: { flexDirection: 'row', alignItems: 'center', gap: space.xs, paddingBottom: space.sm },
  dot: { width: 12, height: 12, borderRadius: 6 },
  second: { marginLeft: space.md },
  bold: { fontFamily: fontFamily.semibold, fontWeight: '600' },
});
