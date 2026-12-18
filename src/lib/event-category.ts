import type { IconName } from '@/components/icon';
import type { Database } from '@/lib/database.types';

export type EventCategory = Database['public']['Enums']['event_category'];

/**
 * A glyph for each kind of event, and the order they are offered in.
 *
 * Shared rather than kept in the composer, because spec 08.6 wants the icon wherever
 * the category appears and not only where it is chosen — the point of the glyph is the
 * reader who cannot read the word. The day's list used a `StatusPill` with no icon
 * named, which drew the neutral tone's clock: on "Local festival" that says nothing,
 * and a clock is what this app draws for *waiting* everywhere else.
 */
export const EVENT_CATEGORIES: { key: EventCategory; icon: IconName }[] = [
  { key: 'religious_islamic', icon: 'moon' },
  { key: 'religious_buddhist', icon: 'mountain' },
  { key: 'cultural_local', icon: 'spark' },
  { key: 'national', icon: 'flag' },
  { key: 'civic_local', icon: 'people' },
];

export function iconForCategory(category: EventCategory): IconName {
  return EVENT_CATEGORIES.find((c) => c.key === category)?.icon ?? 'spark';
}
