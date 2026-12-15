import { useQuery } from '@tanstack/react-query';

import { supabase } from '@/lib/supabase';
import { keys } from './keys';

/**
 * The council seat a village votes in, and who holds it (spec 03.3).
 *
 * The 2026 reorganisation gave Ladakh eight districts and eight hill councils, and the
 * Kargil council was elected on 4 December 2026 with twenty-one seats. A villager's own
 * councillor is the most concrete civic fact the app can carry, and until this existed
 * the directory could name a sarpanch but not the person who sits on the council for
 * them.
 *
 * **Absent is the ordinary answer, not a failure.** `my_constituency()` returns no row
 * when the village is not mapped to a seat, which is true for most of the 129 seeded
 * villages: the breakdown behind this covers the Kargil district council alone, and
 * Drass, Sankoo and Zanskar are their own councils now. So this resolves to `null` and
 * the card renders nothing, the same shape the weather card uses — a village with no
 * seat on this council must not look like a village with a broken app.
 *
 * **A seat can also be held by nobody.** Khangral, Shakar and Chiktan drew no nomination
 * at all, so `councillor_name` is null while the seat itself is real. The screen says the
 * seat is vacant rather than hiding it, because "no councillor" is information a resident
 * of those three places actively needs.
 */

export type Constituency = {
  id: string;
  council: string;
  number: number;
  name: string;
  /** The panchayat halqa within the seat, where the sources name one. */
  halqa: string | null;
  councillor_name: string | null;
  councillor_party: string | null;
  councillor_phone: string | null;
  councillor_photo: string | null;
  /** Where the row came from, shown to anyone who taps through. Not the Gazette. */
  source: string;
};

export function useMyConstituency(villageId: string | null | undefined) {
  return useQuery({
    queryKey: keys.village.constituency(villageId ?? ''),
    enabled: Boolean(villageId),
    // Election results change on election day and not otherwise.
    staleTime: 1000 * 60 * 60 * 24,
    queryFn: async (): Promise<Constituency | null> => {
      const { data, error } = await supabase.rpc('my_constituency');
      if (error) throw error;
      return ((data ?? [])[0] as Constituency | undefined) ?? null;
    },
  });
}
