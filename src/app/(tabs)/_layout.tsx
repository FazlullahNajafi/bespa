import { Text } from 'react-native';
import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from '@/i18n';

import { Icon, type IconName } from '@/components/icon';
import { BottomChromeProvider } from '@/components/screen';
import { layout, semantic, tabLabel } from '@/theme/tokens';
import { useScheme } from '@/theme/use-scheme';

/**
 * The five tabs of the brief (spec 00): Home, Transport, Calendar, Services, Profile.
 *
 * Every tab carries an icon *and* its word, per the low-literacy requirement in spec 08.6
 * — the label is not a placeholder until icons arrive, it is permanent.
 *
 * The icons are not decorative-by-default here but they are still hidden from screen
 * readers: React Navigation already announces the tab by its label, so an announced icon
 * would double it.
 */
const TAB_ICON: Record<string, IconName> = {
  index: 'home',
  transport: 'car',
  // Was 'flag' — the old set had no calendar at all, so the Calendar tab flew a flag.
  calendar: 'calendar',
  community: 'people',
  profile: 'user',
};
export default function TabsLayout() {
  const { t } = useTranslation();
  const scheme = useScheme();
  const colors = semantic(scheme);
  const insets = useSafeAreaInsets();

  return (
    // The bar below pays the bottom safe-area inset, so the screens above it must not.
    <BottomChromeProvider>
      <Tabs
        screenOptions={({ route }) => ({
          headerShown: false,
          tabBarActiveTintColor: colors.primary,
          tabBarInactiveTintColor: colors.textSecondary,
          // The bar has to pay the bottom inset itself. Expo draws edge-to-edge from SDK
          // 54 and Android 15 enforces it, so the window extends under the system
          // navigation bar: without this the labels end exactly where the back/home/recents
          // buttons begin — measured at y=1544 on both — and on a gesture-nav device the
          // home pill lands on top of them.
          //
          // `height` as well as padding, because padding alone shrinks the room left for
          // the icon and label rather than growing the bar.
          tabBarStyle: {
            backgroundColor: colors.surface,
            borderTopColor: colors.border,
            height: layout.tap + 12 + tabLabel.extraHeight + insets.bottom,
            paddingBottom: insets.bottom,
          },
          // The bar's own chrome does not inherit the app's type any more than it
          // inherits its insets: with no label style React Navigation uses the system
          // face, so the tab bar has never actually been in DM Sans. It showed the day
          // Purgi went italic and five upright labels sat under a slanted app.
          //
          // Taken from `fontFamily`, not named outright, so it follows the active
          // language — italic for Purgi, and no family at all for Urdu, where naming one
          // would draw tofu.
          //
          // Family only, no size: naming 12pt here is larger than React Navigation's own
          // default and the italic face is wider again, which truncated "Transport" to
          // "Transpo…" on the test device. The bar is five labels across a phone and has
          // no room to spare.
          tabBarLabelStyle: tabLabel.style,
          // **And the label is our own Text, not a string, because of `numberOfLines`.**
          // React Navigation's Label sets it to 1, which on Android lays the text out as
          // one ellipsizing line measured by ADVANCE WIDTH. Nastaliq's initial kaf and gaf
          // sweep up and to the right well past the cursor they advance to — 5.5dp past it
          // at 15pt — so that stroke falls outside the layout box and is cut. What is left
          // is a short stroke, which is a ل: کمیونٹی reads as لمیونٹی and گھر as ہر.
          //
          // It took five wrong fixes to find, because the same cut looks exactly like a box
          // too small: the line box was grown three times and 6dp of horizontal padding
          // added once, and the rendered pixels came back byte-identical every time.
          // Padding cannot help — it grows the View, not the layout inside it.
          //
          // The proof is `کل` in the weather card: same font, same device, a plain Text at
          // body size, and the kaf draws in full. Passing a component here gets the same
          // plain Text, so it draws in full too.
          tabBarLabel: ({ color, children }) => (
            <Text numberOfLines={tabLabel.lines} style={[tabLabel.style, { color }]}>
              {children}
            </Text>
          ),
          // Without this React Navigation renders its own placeholder, which on Android is
          // an unmapped glyph (tofu) that also leaks into the tab's accessibility label.
          tabBarIcon: ({ color, focused }) => {
            const name = TAB_ICON[route.name] ?? 'circle-outline';
            return <Icon name={name} color={color} size={focused ? 24 : 22} />;
          },
        })}
      >
        <Tabs.Screen name="index" options={{ title: t('tabs.home') }} />
        <Tabs.Screen name="transport" options={{ title: t('tabs.transport') }} />
        <Tabs.Screen name="calendar" options={{ title: t('tabs.calendar') }} />
        <Tabs.Screen name="community" options={{ title: t('tabs.community') }} />
        <Tabs.Screen name="profile" options={{ title: t('tabs.profile') }} />
      </Tabs>
    </BottomChromeProvider>
  );
}
