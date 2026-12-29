import { useCallback, useEffect, useState } from 'react';

import { supabase } from '../supabase';
import { Drivers } from './Drivers';
import { Names } from './Names';
import { Translations } from './Translations';

/**
 * The administrator's panel.
 *
 * Every read and write here goes through a `admin_*` function in
 * `20261226120000_admin_panel.sql`, each of which refuses a caller who is not a super
 * administrator. This page draws what comes back; it does not decide who may see it.
 * Hiding a tab is a courtesy, never a control.
 */

type Tab = 'overview' | 'grants' | 'queue' | 'drivers' | 'words' | 'names';

type Overview = {
  villages: number; people: number; admins: number; drivers: number;
  live_now: number; notices: number; pending_places: number; pending_photos: number;
};
type Grant = {
  id: string; user_id: string; full_name: string | null; village: string | null;
  unit_id: string; unit_name: string; unit_type: string; role: string;
  granted_at: string; granted_by_name: string | null; note: string | null;
};
type Person = {
  id: string; full_name: string | null; email: string; village: string | null;
  roles: string[]; grants: number;
};
type Unit = { id: string; name_en: string; type: string; path: string };
type Pending = {
  kind: string; id: string; label: string; village: string | null;
  submitted_by_name: string | null; created_at: string; storage_path: string | null;
};

function useFail() {
  const [fail, setFail] = useState<string | null>(null);
  // A 403 here means the role went away mid-session, which is worth saying plainly
  // rather than rendering as an empty table that looks like "nothing to do".
  const show = useCallback((e: { message?: string; code?: string } | null) => {
    if (!e) return setFail(null);
    setFail(
      e.code === 'PT403' || e.message?.includes('super administrator')
        ? 'That account is no longer a super administrator.'
        : (e.message ?? 'Something went wrong.'),
    );
  }, []);
  return [fail, show] as const;
}

export function Panel({ email, onSignOut }: { email: string; onSignOut: () => void }) {
  const [tab, setTab] = useState<Tab>('overview');
  const [over, setOver] = useState<Overview | null>(null);
  const [fail, showFail] = useFail();

  const loadOverview = useCallback(async () => {
    const { data, error } = await supabase.rpc('admin_overview');
    if (error) return showFail(error);
    showFail(null);
    setOver((data as Overview[])?.[0] ?? null);
  }, [showFail]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  return (
    <div className="wrap">
      <div className="panelbar">
        <div>
          <strong>Administrator</strong>
          <span className="who">{email}</span>
        </div>
        <button className="quiet small" onClick={onSignOut}>Sign out</button>
      </div>

      <div className="tabs">
        {([
          ['overview', 'Overview'],
          ['grants', 'Admins'],
          ['queue', 'Waiting'],
          ['drivers', 'Drivers'],
          ['words', 'Words'],
          ['names', 'Place names'],
        ] as const).map(
          ([k, label]) => (
            <button
              key={k}
              className={tab === k ? 'tab on' : 'tab'}
              onClick={() => setTab(k)}
            >
              {label}
              {k === 'queue' && over && over.pending_places + over.pending_photos > 0 && (
                <span className="count">{over.pending_places + over.pending_photos}</span>
              )}
            </button>
          ),
        )}
      </div>

      {fail && <div className="msg bad">{fail}</div>}

      {tab === 'overview' && <OverviewTab over={over} />}
      {tab === 'grants' && <GrantsTab onChanged={loadOverview} />}
      {tab === 'queue' && <QueueTab onChanged={loadOverview} />}
      {tab === 'drivers' && <Drivers />}
      {tab === 'words' && <Translations />}
      {tab === 'names' && <Names />}
    </div>
  );
}

function OverviewTab({ over }: { over: Overview | null }) {
  if (!over) return <p className="muted">Reading…</p>;
  const tiles: [string, number, string][] = [
    ['Villages', over.villages, 'in the four districts'],
    ['People', over.people, 'accounts with a profile'],
    ['Administrators', over.admins, 'holding at least one grant'],
    ['Drivers', over.drivers, 'with the driver role'],
    ['Live now', over.live_now, 'vans on the board'],
    ['Notices', over.notices, 'published in all'],
    ['Places waiting', over.pending_places, 'submitted, unreviewed'],
    ['Photos waiting', over.pending_photos, 'submitted, unreviewed'],
  ];
  return (
    <div className="grid tiles">
      {tiles.map(([label, n, sub]) => (
        <div className="card" key={label}>
          <div className="big">{n}</div>
          <h3>{label}</h3>
          <p>{sub}</p>
        </div>
      ))}
    </div>
  );
}

function GrantsTab({ onChanged }: { onChanged: () => void }) {
  const [grants, setGrants] = useState<Grant[] | null>(null);
  const [units, setUnits] = useState<Unit[]>([]);
  const [q, setQ] = useState('');
  const [found, setFound] = useState<Person[] | null>(null);
  const [picked, setPicked] = useState<Person | null>(null);
  const [unitId, setUnitId] = useState('');
  const [role, setRole] = useState('panchayat_admin');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [fail, showFail] = useFail();
  const [done, setDone] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [g, u] = await Promise.all([
      supabase.rpc('admin_list_grants'),
      supabase.rpc('admin_list_units'),
    ]);
    if (g.error) return showFail(g.error);
    if (u.error) return showFail(u.error);
    setGrants(g.data as Grant[]);
    setUnits(u.data as Unit[]);
  }, [showFail]);

  useEffect(() => { void load(); }, [load]);

  async function search(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setDone(null);
    const { data, error } = await supabase.rpc('admin_find_people', { q });
    setBusy(false);
    if (error) return showFail(error);
    showFail(null);
    setFound(data as Person[]);
  }

  async function give() {
    if (!picked || !unitId) return;
    setBusy(true);
    const { error } = await supabase.rpc('admin_grant_role', {
      target: picked.id, unit: unitId, r: role, note: note || null,
    });
    setBusy(false);
    if (error) return showFail(error);
    showFail(null);
    const where = units.find((u) => u.id === unitId)?.name_en ?? 'that place';
    setDone(`${picked.full_name ?? picked.email} now administers ${where}.`);
    setPicked(null); setFound(null); setQ(''); setNote('');
    await load();
    onChanged();
  }

  async function revoke(g: Grant) {
    // Irreversible in the sense that matters: the person loses the village's megaphone
    // the moment it goes, so it is confirmed rather than one stray click.
    const who = g.full_name ?? 'this person';
    if (!window.confirm(`Take ${g.unit_name} away from ${who}?\n\nThey lose the ability to publish notices there immediately.`)) return;
    const { error } = await supabase.rpc('admin_revoke_grant', { grant_id: g.id });
    if (error) return showFail(error);
    showFail(null);
    await load();
    onChanged();
  }

  return (
    <>
      {fail && <div className="msg bad">{fail}</div>}
      {done && <div className="msg ok">{done}</div>}

      <div className="card block">
        <h3>Make someone an administrator</h3>
        <p className="muted">
          A grant names a place, not a person's own village. A grant on a block or a
          district covers every village beneath it.
        </p>

        <form onSubmit={search} className="row">
          <input
            placeholder="Search a name or email"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            aria-label="Search for a person"
          />
          <button type="submit" disabled={busy || !q.trim()} className="narrow">Search</button>
        </form>

        {found?.length === 0 && <p className="muted">Nobody matches that.</p>}
        {found && found.length > 0 && (
          <ul className="people">
            {found.map((p) => (
              <li key={p.id}>
                <button
                  className={picked?.id === p.id ? 'person on' : 'person'}
                  onClick={() => setPicked(p)}
                >
                  <strong>{p.full_name ?? '(no name)'}</strong>
                  <span>{p.email}</span>
                  <span className="muted">
                    {p.village ?? 'no village'}
                    {p.grants > 0 && ` · already administers ${p.grants}`}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}

        {picked && (
          <div className="give">
            <label htmlFor="unit">Place</label>
            <select id="unit" value={unitId} onChange={(e) => setUnitId(e.target.value)}>
              <option value="">Choose a village, block or district…</option>
              {units.map((u) => (
                <option key={u.id} value={u.id}>
                  {'\u00A0'.repeat((u.path.split('.').length - 1) * 2)}
                  {u.name_en} · {u.type}
                </option>
              ))}
            </select>

            <label htmlFor="role">Role</label>
            <select id="role" value={role} onChange={(e) => setRole(e.target.value)}>
              <option value="panchayat_admin">Panchayat admin</option>
              <option value="district_admin">District admin</option>
            </select>

            <label htmlFor="note">Why (kept with the grant)</label>
            <input
              id="note"
              placeholder="elected 2026, verified by phone"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />

            <button onClick={() => void give()} disabled={busy || !unitId}>
              Grant it
            </button>
          </div>
        )}
      </div>

      <h3 className="section">Who administers what</h3>
      {!grants && <p className="muted">Reading…</p>}
      {grants?.length === 0 && (
        <p className="muted">
          Nobody holds a grant yet. Until someone does, no sarpanch can publish a notice.
        </p>
      )}
      {grants && grants.length > 0 && (
        <table className="list">
          <thead>
            <tr><th>Person</th><th>Administers</th><th>Role</th><th>Since</th><th /></tr>
          </thead>
          <tbody>
            {grants.map((g) => (
              <tr key={g.id}>
                <td>
                  <strong>{g.full_name ?? '(no name)'}</strong>
                  <div className="muted">{g.village ?? 'no village'}</div>
                </td>
                <td>
                  {g.unit_name}
                  <div className="muted">{g.unit_type}</div>
                </td>
                <td>{g.role.replace('_', ' ')}</td>
                <td>
                  {new Date(g.granted_at).toLocaleDateString()}
                  {g.note && <div className="muted">{g.note}</div>}
                </td>
                <td>
                  <button className="quiet small" onClick={() => void revoke(g)}>Revoke</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}

function QueueTab({ onChanged }: { onChanged: () => void }) {
  const [items, setItems] = useState<Pending[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [fail, showFail] = useFail();

  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc('admin_pending_queue');
    if (error) return showFail(error);
    showFail(null);
    setItems(data as Pending[]);
  }, [showFail]);

  useEffect(() => { void load(); }, [load]);

  async function decide(item: Pending, approve: boolean) {
    const reason = approve
      ? null
      : window.prompt(`Why is "${item.label}" being turned down?\n\nThe person who sent it is told.`);
    if (!approve && reason === null) return;
    setBusy(item.id);
    const { error } =
      item.kind === 'place'
        ? await supabase.rpc('review_place', { place_id: item.id, approve, reason })
        : await supabase.rpc('review_gallery_image', { image_id: item.id, approve, reason });
    setBusy(null);
    if (error) return showFail(error);
    showFail(null);
    await load();
    onChanged();
  }

  return (
    <>
      {fail && <div className="msg bad">{fail}</div>}
      {!items && <p className="muted">Reading…</p>}
      {items?.length === 0 && (
        <p className="muted">Nothing is waiting. Places and photos appear here when villagers send them.</p>
      )}
      {items && items.length > 0 && (
        <table className="list">
          <thead>
            <tr><th>What</th><th>Village</th><th>Sent by</th><th>When</th><th /></tr>
          </thead>
          <tbody>
            {items.map((it) => (
              <tr key={`${it.kind}-${it.id}`}>
                <td>
                  <strong>{it.label}</strong>
                  <div className="muted">{it.kind}</div>
                </td>
                <td>{it.village ?? '—'}</td>
                <td>{it.submitted_by_name ?? '—'}</td>
                <td>{new Date(it.created_at).toLocaleDateString()}</td>
                <td className="actions">
                  <button
                    className="small"
                    disabled={busy === it.id}
                    onClick={() => void decide(it, true)}
                  >
                    Approve
                  </button>
                  <button
                    className="quiet small"
                    disabled={busy === it.id}
                    onClick={() => void decide(it, false)}
                  >
                    Turn down
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
