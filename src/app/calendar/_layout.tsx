import { Stack } from 'expo-router';

/**
 * The calendar's own screens, pushed over the tabs — same arrangement as `notices/` and
 * `profile/`, and for the same reason: `Screen` pays the status-bar inset itself, so a
 * native header would pay it twice.
 */
export default function CalendarLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
