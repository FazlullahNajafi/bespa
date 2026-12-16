import { useQuery } from '@tanstack/react-query';

import { supabase } from '@/lib/supabase';
import { keys } from './keys';

/**
 * The dual calendar (spec 05.1–05.3).
 *
 * Two queries, and they are deliberately separate. Events belong to a month and are
 * fetched a month at a time, because that is how the screen is read — swiped. The Hijri
 * offset belongs to a district and never changes while anyone is scrolling, so it is
 * fetched once and shared across every month on the screen.
 *
 * **The offset is not a detail.** An algorithmic Hijri date disagrees with the day Kargil
 * observes, so every date drawn in this module passes through `my_hijri_offset()` before
 * it is shown. See `lib/hijri.ts` for why that correction is ours rather than a library's.
 */

export type EventCategory =
  | 'religious_islamic'
  | 'religious_buddhist'
  | 'cultural_local'
  | 'national'
  | 'civic_local';

export type VillageEvent = {
  id: string;
  title: string;
  description: string | null;
  category: EventCategory;
  /** ISO date, Gregorian. The Hijri equivalent is derived, never stored. */
  starts_on: string;
  ends_on: string | null;
  /** Records why next year's date moves by eleven days rather than being a typo. */
  follows_hijri: boolean;
};

/**
 * The district's correction, in days.
 *
 * Defaults to zero rather than failing: a village whose district has never had an offset
 * set still gets a calendar, and an uncorrected Hijri date is wrong by a day at worst
 * while no calendar at all is useless. `staleTime` is long because this changes when a
 * moon is sighted, not when a screen is opened.
 */
export function useHijriOffset(villageId: string | null | undefined) {
  return useQuery({
    queryKey: keys.village.hijriOffset(villageId ?? ''),
    enabled: Boolean(villageId),
    staleTime: 1000 * 60 * 60 * 6,
    queryFn: async (): Promise<number> => {
      const { data, error } = await supabase.rpc('my_hijri_offset');
      if (error) throw error;
      return typeof data === 'number' ? data : 0;
    },
  });
}

/**
 * Every event touching a month, including the ones that start before it and end inside it.
 *
 * The overlap test is why this is not a simple `starts_on` range: a three-day festival
 * beginning on the 31st belongs to both months, and a villager opening the second one
 * must still see it. `ends_on` is null for a single day, so it falls back to `starts_on`.
 */
export function useMonthEvents(villageId: string | null | undefined, month: Date) {
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const last = new Date(month.getFullYear(), month.getMonth() + 1, 0);
  const iso = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

  return useQuery({
    queryKey: keys.village.events(villageId ?? '', iso(first).slice(0, 7)),
    enabled: Boolean(villageId),
    staleTime: 1000 * 60 * 5,
    queryFn: async (): Promise<VillageEvent[]> => {
      const { data, error } = await supabase
        .from('events')
        .select('id, title, description, category, starts_on, ends_on, follows_hijri')
        .lte('starts_on', iso(last))
        .or(`ends_on.gte.${iso(first)},and(ends_on.is.null,starts_on.gte.${iso(first)})`)
        .order('starts_on');

      if (error) throw error;
      return (data ?? []) as VillageEvent[];
    },
  });
}

/** Which days of a month carry an event, for the dots on the grid. */
export function daysWithEvents(events: VillageEvent[], month: Date): Set<number> {
  const days = new Set<number>();
  const lastDay = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();

  for (const event of events) {
    const start = new Date(`${event.starts_on}T00:00:00`);
    const end = event.ends_on ? new Date(`${event.ends_on}T00:00:00`) : start;

    for (let day = 1; day <= lastDay; day += 1) {
      const date = new Date(month.getFullYear(), month.getMonth(), day);
      if (date >= start && date <= end) days.add(day);
    }
  }
  return days;
}

/** The events covering one day, a multi-day festival on each of its days included. */
export function eventsOn(events: VillageEvent[], date: Date): VillageEvent[] {
  return events.filter((event) => {
    const start = new Date(`${event.starts_on}T00:00:00`);
    const end = event.ends_on ? new Date(`${event.ends_on}T00:00:00`) : start;
    const day = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    return day >= start && day <= end;
  });
}
