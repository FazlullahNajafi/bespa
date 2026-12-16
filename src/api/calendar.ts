import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { supabase } from '@/lib/supabase';
import { toErrorCode, type ErrorCode } from '@/lib/errors';
import { registerHandler, submit } from '@/lib/outbox';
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

// ---------------------------------------------------------------------------
// Writing
// ---------------------------------------------------------------------------

export type EventDraft = {
  geoUnitId: string;
  title: string;
  description: string | null;
  category: EventCategory;
  /** ISO date. */
  startsOn: string;
  /** ISO date, or null for a single day. */
  endsOn: string | null;
  followsHijri: boolean;
  /** Stable across retries, so a queued event cannot be published twice. */
  draftId: string;
};

const PUBLISH_EVENT = 'publish_event';

/**
 * Through the outbox like every other mutation, online or not (spec 10.3).
 *
 * It matters more here than it looks: an admin adding next month's festivals is doing it
 * sitting somewhere, often with one bar, and a form that loses its contents because the
 * request failed is a form nobody fills in twice.
 *
 * Registered at module load rather than in the hook, so an event written with no signal
 * still sends on the next cold start that finds one.
 */
registerHandler<EventDraft, string>(PUBLISH_EVENT, async (draft) => {
  const { data, error } = await supabase.rpc('publish_event', {
    geo_unit: draft.geoUnitId,
    title: draft.title,
    starts_on: draft.startsOn,
    category: draft.category,
    description: draft.description ?? undefined,
    ends_on: draft.endsOn ?? undefined,
    follows_hijri: draft.followsHijri,
  });
  if (error) throw error;
  return data as string;
});

export type WriteResult =
  | { ok: true }
  | { ok: false; code: ErrorCode }
  /** Offline: written to the outbox, and it will send. */
  | { ok: false; queued: true };

export function usePublishEvent() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: async (draft: EventDraft): Promise<WriteResult> => {
      const result = await submit<string>({
        kind: PUBLISH_EVENT,
        payload: draft,
        idempotencyKey: `${PUBLISH_EVENT}:${draft.draftId}`,
      });

      if (result.status === 'done') return { ok: true };
      if (result.status === 'queued') return { ok: false, queued: true };
      return { ok: false, code: result.code };
    },
    // Every month is cached separately under the village, so one broad invalidation
    // covers the month written to and the ones a multi-day event spills into.
    onSuccess: (result) => {
      if (result.ok) void client.invalidateQueries({ queryKey: ['village'] });
    },
  });
}

export function useWithdrawEvent() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: async (id: string): Promise<WriteResult> => {
      const { error } = await supabase.rpc('withdraw_event', { event: id });
      if (error) return { ok: false, code: toErrorCode(error) };
      return { ok: true };
    },
    onSuccess: (result) => {
      if (result.ok) void client.invalidateQueries({ queryKey: ['village'] });
    },
  });
}

// ---------------------------------------------------------------------------
// The correction
// ---------------------------------------------------------------------------

export type OffsetEntry = {
  offset_days: number;
  set_by_name: string | null;
  set_at: string;
  note: string | null;
};

/** Who has set this district's correction, and when. Readable by anyone signed in. */
export function useOffsetHistory(unitId: string | null | undefined) {
  return useQuery({
    queryKey: ['hijriOffsetHistory', unitId ?? ''],
    enabled: Boolean(unitId),
    staleTime: 1000 * 60,
    queryFn: async (): Promise<OffsetEntry[]> => {
      const { data, error } = await supabase.rpc('hijri_offset_history', { unit: unitId! });
      if (error) throw error;
      return (data ?? []) as OffsetEntry[];
    },
  });
}

/**
 * Direct rather than queued, unlike everything else here.
 *
 * The caller is an admin who has just sighted the moon and needs to know the correction
 * took — "queued" is not an answer when the question is what date the whole village sees
 * tomorrow morning. The same reasoning the driver documents follow.
 */
export function useSetHijriOffset() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: async (args: {
      unitId: string;
      days: number;
      note?: string;
    }): Promise<WriteResult> => {
      const { error } = await supabase.rpc('set_hijri_offset', {
        unit: args.unitId,
        days: args.days,
        why: args.note?.trim() || undefined,
      });
      if (error) return { ok: false, code: toErrorCode(error) };
      return { ok: true };
    },
    onSuccess: (result) => {
      if (!result.ok) return;
      // The offset moves every date in every month, so nothing cached survives it.
      void client.invalidateQueries({ queryKey: ['village'] });
      void client.invalidateQueries({ queryKey: ['hijriOffsetHistory'] });
    },
  });
}
