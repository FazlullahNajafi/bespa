import { useCallback, useEffect, useMemo, useState } from 'react';

import { supabase } from '../supabase';

/**
 * The Urdu names of places.
 *
 * `geo_units.name_ur` was null for all 129 villages and all 15 blocks — 3 rows of 150
 * carried one — so an Urdu reader walked the list that sets their tenancy in Latin
 * script, and the picker's subtitle, written for exactly this, drew nothing.
 *
 * Every row here is pre-filled with a **machine transliteration**, which lives in its
 * own column and which the app never reads. That separation is the point. A wrong
 * village name does not look wrong — it looks like a different village, and picking it
 * sets the tenancy that gates the directory, the notices and the transport. Writing
 * drafts straight into `name_ur` would have published 129 guesses to villagers as fact
 * and left nothing downstream able to tell a guess from a name.
 *
 * So a draft is grey until somebody who reads the script presses Save. Only then does
 * it become `name_ur`, and only then does a phone show it.
 */

type Row = {
  id: string;
  type: string;
  name_en: string;
  name_ur: string | null;
  name_ur_draft: string | null;
  parent_name: string | null;
  district_name: string | null;
};

/**
 * Names whose Latin spelling genuinely underdetermines the Urdu, listed in
 * scripts/draft-village-names.py. Not a confidence score — the specific choice that was
 * made without evidence, so a reviewer knows what to look at rather than being told to
 * check everything equally.
 */
const UNSURE: Record<string, string> = {
  Throngos: 'whether the ر carries a vowel',
  Jusgund: 'ج or ژ; گند or گنڈ',
  Itchoo: 'aspirated چھ or plain چ',
  Itcher: 'same as Itchoo, and they may not match',
  Mulbekh: 'final کھ or خ',
  Kukstay: 'the damma is used here and nowhere else',
  "Ating'": 'the apostrophe in the source is dropped',
  'Taiket/Khandi': 'two names in one row',
  'Remala/Skagam': 'two names in one row',
  'Salapi/Gapak': 'two names in one row',
  'Lato (Fultuks)': 'the parenthetical is a revenue qualifier',
  Haniskote: 'کوٹ assumes Hindi/Urdu "kot"',
  Rambirpora: 'پورہ follows Kashmiri usage',
  Kargil: "both کرگل and کارگل are written; the district's own usage should win",
  Soudh: 'سود or سودھ',
  Zanskar: 'زنسکار or زنگسکار',
};

export function Names() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState<string | null>(null);
  const [saved, setSaved] = useState<Record<string, boolean>>({});
  const [fail, setFail] = useState<string | null>(null);
  const [onlyUnconfirmed, setOnlyUnconfirmed] = useState(true);
  const [q, setQ] = useState('');

  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc('admin_list_geo_names');
    if (error) { setFail(error.message); return; }
    const list = (data ?? []) as Row[];
    setRows(list);
    // The input starts at the confirmed name where there is one, and at the draft
    // otherwise — so Save on an untouched row means "the draft is right", which is the
    // commonest action and should cost one press.
    setDrafts(Object.fromEntries(list.map((r) => [r.id, r.name_ur ?? r.name_ur_draft ?? ''])));
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function save(row: Row) {
    const value = drafts[row.id] ?? '';
    setSaving(row.id);
    setFail(null);
    const { error } = await supabase.rpc('admin_set_geo_name', { unit: row.id, name_ur: value });
    setSaving(null);
    if (error) { setFail(error.message); return; }
    setSaved((s) => ({ ...s, [row.id]: true }));
    setRows((rs) => rs?.map((r) => (r.id === row.id ? { ...r, name_ur: value || null } : r)) ?? rs);
  }

  const shown = useMemo(() => {
    if (!rows) return [];
    const needle = q.trim().toLowerCase();
    return rows.filter((r) => {
      if (onlyUnconfirmed && r.name_ur) return false;
      if (!needle) return true;
      return (
        r.name_en.toLowerCase().includes(needle)
        || (r.parent_name ?? '').toLowerCase().includes(needle)
        || (r.district_name ?? '').toLowerCase().includes(needle)
      );
    });
  }, [rows, onlyUnconfirmed, q]);

  const confirmed = rows?.filter((r) => r.name_ur).length ?? 0;

  return (
    <div className="stack">
      <div className="card">
        <h3>Village names in Urdu</h3>
        <p className="muted">
          Every box is pre-filled with a machine transliteration. The app does not show
          it — it shows nothing — until you press Save. A wrong village name does not
          look wrong, it looks like a different village, so nothing here reaches a phone
          on a guess.
        </p>
        <p className="muted">
          <strong>{confirmed}</strong> of {rows?.length ?? '…'} confirmed.
        </p>
        <div className="row">
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Find a village, block or district"
            aria-label="Search places"
          />
          <label className="check">
            <input
              type="checkbox"
              checked={onlyUnconfirmed}
              onChange={(e) => setOnlyUnconfirmed(e.target.checked)}
            />
            Only unconfirmed
          </label>
        </div>
      </div>

      {fail && <p className="fail">{fail}</p>}

      {!rows ? (
        <p className="muted">Loading…</p>
      ) : shown.length === 0 ? (
        <p className="muted">Nothing left here.</p>
      ) : (
        <ul className="plain">
          {shown.map((row) => {
            const value = drafts[row.id] ?? '';
            const isDraft = !row.name_ur && value === (row.name_ur_draft ?? '');
            const unsure = UNSURE[row.name_en];
            return (
              <li key={row.id} className="card phrase">
                <div className="en">
                  {row.name_en}
                  <span className="muted keyline">
                    {' · '}{row.type}
                    {row.parent_name && <> · {row.parent_name}</>}
                    {row.district_name && <> · {row.district_name}</>}
                  </span>
                </div>
                {unsure && <div className="warn">uncertain — {unsure}</div>}
                <div className="row">
                  <input
                    className={isDraft ? 'draft' : undefined}
                    value={value}
                    dir="rtl"
                    lang="ur"
                    placeholder="اردو نام"
                    onChange={(e) => setDrafts((d) => ({ ...d, [row.id]: e.target.value }))}
                    aria-label={`Urdu name for ${row.name_en}`}
                  />
                  <button
                    type="button"
                    className="save"
                    disabled={saving === row.id}
                    onClick={() => void save(row)}
                  >
                    {saving === row.id ? 'Saving…' : row.name_ur ? 'Update' : 'Save'}
                  </button>
                </div>
                <div className="phrasefoot">
                  {isDraft && <span className="muted">draft — not shown in the app</span>}
                  {row.name_ur && saved[row.id] && <span className="ok">saved</span>}
                  {row.name_ur && !saved[row.id] && <span className="ok">confirmed</span>}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
