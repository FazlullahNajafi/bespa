import * as Updates from 'expo-updates';
import { StyleSheet, Text, View } from 'react-native';

import { useTranslation } from '@/i18n';
import { space, type } from '@/theme/tokens';
import { useColors } from '@/theme/use-scheme';

/**
 * Which version of the app this actually is — the line at the bottom of Profile.
 *
 * It exists because of a day spent reading logcat to answer "has the update landed?".
 * Two OTA updates were published, the phone downloaded both, and nothing on the screen
 * could tell them apart from the build they were published against — the only strings
 * that differed lived behind a modal nobody could open. The question "what is this
 * phone running" has to be answerable by looking at the phone.
 *
 * `isEmbeddedLaunch` is the one that matters: true means the JavaScript baked into the
 * APK, false means a downloaded update. It is the difference between "the fix has not
 * shipped" and "the fix shipped and is wrong", and from outside the two look identical.
 *
 * In development none of it is meaningful — the bundle comes from Metro over the cable —
 * so the line is not drawn at all rather than printing something untrue.
 */
export function BuildStamp() {
  const { t } = useTranslation();
  const colors = useColors();

  if (__DEV__) return null;

  const update = Updates.isEmbeddedLaunch
    ? t('profile.build.embedded')
    : // Six characters is enough to match against `eas update:list` and short enough
      // to read down a telephone, which is how it will actually be asked for.
      (Updates.updateId ?? '').slice(0, 6);

  return (
    <View style={styles.row}>
      <Text style={[type.caption, { color: colors.textFaint }]}>
        {t('profile.build.stamp', {
          version: Updates.runtimeVersion ?? '?',
          channel: Updates.channel ?? '?',
          update,
        })}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { alignItems: 'center', paddingTop: space.md },
});
