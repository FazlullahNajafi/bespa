import { useEffect, useState } from 'react';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as SplashScreen from 'expo-splash-screen';
import * as Updates from 'expo-updates';

// Side-effect import: initialises i18next before any screen calls useTranslation().
import i18n, { syncDirection, type Language } from '@/i18n';
import { applyCachedTranslations, refreshTranslations } from '@/i18n/live';
import { applyPendingUpdate } from '@/lib/apply-update';
import { ThemeChoiceProvider } from '@/theme/theme-choice';
import { LiveLocationProvider } from '@/features/rides/live-location';
import { restart, storedLanguage } from '@/lib/language';
import { persistOptions, queryClient } from '@/lib/queryClient';
import { useSession } from '@/store/session';
import { useMyProfile } from '@/api/profile';
import { startConnectivityWatch, useOnReconnect } from '@/lib/net';
import { drain } from '@/lib/outbox';
import { registerForPush } from '@/lib/push';
import { initSentry, wrapRoot } from '@/lib/sentry';
import { useScheme } from '@/theme/use-scheme';
import { semantic } from '@/theme/tokens';

void SplashScreen.preventAutoHideAsync();

// Before the tree renders, so a crash in the first paint is still reported. A no-op
// until EXPO_PUBLIC_SENTRY_DSN is set.
initSentry();

/**
 * Auth gate. Runs after the persisted session has been read, so a returning user goes
 * straight to Home without a flash of the sign-in screen — which matters more here than
 * usual, because cold starts on a 2 GB Android are slow enough for a flash to register.
 *
 * Three states, not two: signed out, signed in without a village, and signed in. The
 * middle one exists because `village_id` is the tenancy key — a session without one can
 * see nothing, since every village-scoped RLS policy compares against it.
 */
function useAuthRedirect() {
  const { session, ready } = useSession();
  const profile = useMyProfile(session?.user.id);
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (!ready) return;

    const group = segments[0];
    const inAuthGroup = group === '(auth)';
    const inOnboarding = group === '(onboarding)';

    if (!session) {
      if (!inAuthGroup) router.replace('/(auth)/sign-in');
      void SplashScreen.hideAsync();
      return;
    }

    // Hold the decision until the profile resolves. Deciding early would bounce a
    // returning user through onboarding on every cold start, while the query is still
    // in flight.
    if (profile.isPending) return;

    // If the profile could not be fetched at all — offline, most likely — assume the
    // user is set up rather than trapping them in onboarding they cannot complete.
    const needsVillage = profile.data ? profile.data.village_id === null : false;

    // The first step, where the design puts it: before the location flow, because it
    // asks nothing about where anyone lives (spec 03.6, design `screens-profile.jsx`).
    // An occupation is what makes the village directory worth opening, and asking for it
    // from profile edit alone was asking nobody.
    const needsOccupation = profile.data ? profile.data.occupation_asked_at === null : false;

    // The second onboarding state, and the reason spec 03.4 asks for a dedicated screen:
    // the defaults publish a new profile to the whole village, phone number included, so
    // someone who would not have chosen that has to be asked before it is true of them.
    // Only after a village exists — every option on that screen is phrased in terms of
    // one, and until then there is nobody for "my village" to mean.
    const needsPrivacy =
      !needsVillage && !needsOccupation && profile.data
        ? profile.data.privacy_reviewed_at === null
        : false;

    // The fourth step, and the only conditional one: a driver is asked for the papers
    // spec 04.5 gates posting on. Last, because village and privacy decide whether the
    // app can show anything at all and a new driver should reach a working app before
    // being asked to photograph a licence.
    //
    // It is a flag and not a `router.push` from the occupation screen, which is what
    // was tried first and never appeared — this gate replaces the route the moment the
    // profile refetches, and a push cannot win against that.
    const needsDriverPapers =
      !needsVillage && !needsOccupation && !needsPrivacy && profile.data
        ? profile.data.occupation === 'driver' &&
          profile.data.driver_docs_asked_at === null
        : false;

    // Onboarding now has two screens, so "am I already in the group" is no longer a
    // precise enough question — without checking which one, the privacy branch would
    // re-replace itself on every render of the screen it just routed to.
    //
    // Read through `readonly string[]` rather than indexing the tuple directly. With
    // typed routes on, `useSegments()` returns a tuple whose length depends on
    // `.expo/types/router.d.ts` — which is generated by the dev server and gitignored,
    // so it exists on this machine and not on a fresh checkout. Indexing `[1]` therefore
    // compiles here and fails CI with "Tuple type '[string]' of length '1' has no
    // element at index '1'", which is what turned the app job red for six commits.
    const step: string | undefined = (segments as readonly string[])[1];

    if (needsOccupation) {
      if (!(inOnboarding && step === 'occupation')) {
        router.replace('/(onboarding)/occupation');
      }
    } else if (needsVillage) {
      if (!(inOnboarding && step === 'pick-village')) {
        router.replace('/(onboarding)/pick-village');
      }
    } else if (needsPrivacy) {
      if (!(inOnboarding && step === 'privacy')) router.replace('/(onboarding)/privacy');
    } else if (needsDriverPapers) {
      if (!(inOnboarding && step === 'driver-papers')) {
        router.replace('/(onboarding)/driver-papers');
      }
    } else if (inAuthGroup || inOnboarding) {
      router.replace('/(tabs)');
    }

    void SplashScreen.hideAsync();
  }, [ready, session, profile.isPending, profile.data, segments, router]);

  // Handed back so the navigator can register for push once a village exists, without
  // mounting the profile query a second time.
  return profile.data?.village_id ?? null;
}

/**
 * Split from RootLayout on purpose: the gate reads the profile through TanStack Query, so
 * it has to run *inside* the provider, not in the component that renders it.
 */
function RootNavigator() {
  const scheme = useScheme();
  const colors = semantic(scheme);

  const villageId = useAuthRedirect();

  // One connectivity source for the whole app: it drives TanStack's onlineManager (which
  // makes the already-configured `refetchOnReconnect` actually fire) and wakes the
  // outbox. Started here rather than at module load so it is torn down with the tree.
  useEffect(() => startConnectivityWatch(), []);

  /**
   * Translations a translator in Kargil typed on the website, laid over the bundled
   * strings (`i18n/live.ts`).
   *
   * Cache first and then the network, in that order and not the other way round: a
   * villager on the edge of a valley should not watch English while a request decides
   * whether it will finish, and one opening the app with no signal should still get
   * the phrases that arrived last week. Every failure here leaves the bundled strings
   * exactly as they are.
   */
  useEffect(() => {
    applyCachedTranslations(i18n.language as Language);
    void refreshTranslations(i18n.language as Language);
  }, []);

  // Drains at start and on every reconnect, so work queued offline leaves without the
  // user having to revisit the screen that created it.
  useOnReconnect(() => void drain());

  /**
   * Register for push once the user is actually a member of a village.
   *
   * Not at sign-in: a token is only useful once there is a village to scope notices to,
   * and asking for the notification permission on the very first screen — before the app
   * has shown anyone anything — is how an app gets refused and then muted.
   *
   * Runs on every launch rather than once, because the token can change (reinstall,
   * restore, a cleared app) and because `register_my_device` re-points a shared handset
   * at whoever is signed in now. It is idempotent server-side, and it fails soft.
   */
  useEffect(() => {
    if (!villageId) return;
    void registerForPush();
  }, [villageId]);

  return (
    <>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Screen name="(auth)" />
        <Stack.Screen name="(onboarding)" />
        <Stack.Screen name="(tabs)" />
        {/* Pushed over the tabs rather than living inside them — see profile/_layout. */}
        <Stack.Screen name="profile" />
        <Stack.Screen name="notices" />
        <Stack.Screen name="directory" />
        <Stack.Screen name="gallery" />
      </Stack>
    </>
  );
}

/**
 * `useFonts` rather than the `expo-font` config plugin, which the SDK 57 docs otherwise
 * prefer. The plugin does not run on web, and more importantly it derives the family name
 * per platform — from the filename on Android, from the font's own metadata on iOS — so
 * `DMSans-SemiBold` on one platform is `DM Sans` on the other. Loading at runtime makes
 * the key here the family name everywhere, which is what `theme/tokens` relies on.
 */
function RootLayout() {
  /**
   * The stored language, applied before the first paint.
   *
   * i18next has already initialised from the device language by the time this runs —
   * it does that at import — so without this step a user who chose Purgi would watch
   * the app open in English every launch. AsyncStorage is async and `init` is not, so
   * the read happens here and the splash is held for it, next to the fonts.
   */
  const [languageReady, setLanguageReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void storedLanguage().then((lang) => {
      if (cancelled) return;
      if (lang && lang !== i18n.language) void i18n.changeLanguage(lang);

      /**
       * Reconcile the native layout direction with whatever language we have ended up in.
       *
       * Almost always a no-op. It matters after someone tries Urdu and then switches to
       * something left-to-right: `forceRTL(true)` persists natively, so without this the
       * app relaunches for ever in a left-to-right language with a mirrored layout —
       * reversed tabs, right-aligned headings, `-12°` drawn as `12°-`. Found on the
       * device doing precisely that.
       *
       * A restart here is silent and immediate: nothing has been drawn yet, so there is
       * no work to lose and nobody to warn.
       */
      const { needsRestart } = syncDirection((lang ?? i18n.language) as Language);
      if (needsRestart) {
        void restart();
        return;
      }

      setLanguageReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  /**
   * Launch a downloaded update, if one has been waiting.
   *
   * `expo-updates` is meant to do this by itself at the next cold start and does not —
   * three updates were published to this build, every one downloaded, and every startup
   * ended with `isUpdatePending=true` while Profile still read `as installed`.
   *
   * Deliberately *not* a gate on the splash screen. `reloadAsync` tears down the JS
   * context, so its promise never resolves — a gate waiting on it holds the splash for
   * ever, which is exactly what happened on the device: no crash, no log, a grey
   * rectangle. The app renders normally and the restart, if it comes, replaces the tree
   * underneath. A moment of the old screen is a far cheaper failure than a white one.
   *
   * Guarded on `isEmbeddedLaunch` so this can only ever climb *off* the bundle baked
   * into the APK. Once a downloaded update is running the flag is false and nothing
   * here fires again, which is what stops a restart loop on somebody's phone.
   */
  const { isUpdatePending } = Updates.useUpdates();

  useEffect(() => {
    if (!Updates.isEmbeddedLaunch) return;
    void applyPendingUpdate(isUpdatePending);
  }, [isUpdatePending]);

  const [fontsLoaded, fontError] = useFonts({
    'DMSans-Regular': require('../../assets/fonts/DMSans-Regular.ttf'),
    'DMSans-Medium': require('../../assets/fonts/DMSans-Medium.ttf'),
    'DMSans-SemiBold': require('../../assets/fonts/DMSans-SemiBold.ttf'),
    'DMSans-Bold': require('../../assets/fonts/DMSans-Bold.ttf'),

    // Purgi in Latin script is set in these. Two faces rather than four: the scale needs
    // a body weight and a heading weight, and instancing two more from the variable font
    // would add 120 KB to say something the slant already says.
    'DMSans-Italic': require('../../assets/fonts/DMSans-Italic.ttf'),
    'DMSans-SemiBoldItalic': require('../../assets/fonts/DMSans-SemiBoldItalic.ttf'),

    // Urdu, in Nastaliq, which is how Urdu is read here — Naskh is what a phone falls
    // back to, not what anyone chooses. One face, and the variable file rather than a
    // static instance: instancing it came out LARGER (1,009 KB against 674), because
    // the bulk is thousands of contextual ligature glyphs that no instancing or
    // subsetting can drop while the Arabic range stays. Android renders its default
    // instance, so there is no second weight; Nastaliq is rarely set with one anyway,
    // and the scale separates headings by size.
    'NotoNastaliqUrdu': require('../../assets/fonts/NotoNastaliqUrdu-Regular.ttf'),
    'NotoSerifTibetan': require('../../assets/fonts/NotoSerifTibetan-Regular.ttf'),
  });

  // Hold behind the splash rather than render in a fallback face and reflow. A load
  // *failure* is different: proceed on system fonts instead of trapping the user behind a
  // splash screen forever over a typeface.
  if ((!fontsLoaded && !fontError) || !languageReady) return null;

  return (
    <PersistQueryClientProvider client={queryClient} persistOptions={persistOptions}>
      <SafeAreaProvider>
        {/* Outside the navigator, so changing the scheme re-renders every screen at
            once rather than only the one the chooser happens to be sitting on. */}
        <ThemeChoiceProvider>
          {/* Inside the scheme provider, because Muharram overrules the scheme and
              the season has to be resolvable before `useScheme` answers. */}
          
            <LiveLocationProvider>
              <RootNavigator />
            </LiveLocationProvider>
          
        </ThemeChoiceProvider>
      </SafeAreaProvider>
    </PersistQueryClientProvider>
  );
}

/**
 * `Sentry.wrap` is what attaches the error boundary and the navigation instrumentation to
 * the root. Without it the SDK reports native crashes but not a React render error, which
 * is the kind this app is most likely to produce.
 */
export default wrapRoot(RootLayout);
