import { useCallback, useEffect, useState } from 'react';

import { supabase } from '../supabase';

/**
 * The driver review queue.
 *
 * `go_live` refuses anybody who is not `is_verified_driver`, and since the DigiLocker
 * subscription lapsed a driver photographs their licence instead. `driver_review_queue`
 * and `review_driver_document` have been in the database since 20261107140000 and
 * nothing anywhere could call them, which is why one driver is verified and the rest
 * cannot put a van on the board.
 *
 * **A licence photograph is not in the `images` bucket.** It lives in a private
 * `documents` bucket whose objects are readable by their owner and by a reviewer, so
 * the photo is fetched through a signed URL that expires. Nothing here puts a licence
 * on a public URL, even for a minute.
 *
 * **Your own paperwork is never in your queue.** `driver_review_queue` excludes it, and
 * `review_driver_document` refuses it regardless — a card whose buttons both fail is a
 * worse answer than no card. So testing this needs a second account.
 */

type Doc = {
  user_id: string; full_name: string | null; kind: string;
  storage_path: string; submitted_at: string;
};

export function Drivers() {
  const [queue, setQueue] = useState<Doc[] | null>(null);
  const [shots, setShots] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [fail, setFail] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc('driver_review_queue');
    if (error) return setFail(error.message);
    setFail(null);
    const docs = (data as Doc[]) ?? [];
    setQueue(docs);

    // Signed, short-lived, one per document. A licence is the most private thing this
    // app holds; five minutes is long enough to look at and not long enough to leak.
    const signed: Record<string, string> = {};
    await Promise.all(docs.map(async (d) => {
      const { data: s } = await supabase.storage
        .from('documents')
        .createSignedUrl(d.storage_path, 300);
      if (s?.signedUrl) signed[d.storage_path] = s.signedUrl;
    }));
    setShots(signed);
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function decide(doc: Doc, approve: boolean) {
    const reason = approve
      ? null
      : window.prompt(
          `Why is this licence being turned down?\n\n` +
          `${doc.full_name ?? 'The driver'} reads this, and has to know what to send instead.`,
        );
    if (!approve && !reason?.trim()) return;

    if (approve && !window.confirm(
      `Approve ${doc.full_name ?? 'this driver'}?\n\n` +
      `They will be able to put a van on the live board and carry passengers.`,
    )) return;

    setBusy(doc.storage_path);
    const { error } = await supabase.rpc('review_driver_document', {
      driver: doc.user_id, kind: doc.kind, approve, reason: reason ?? null,
    });
    setBusy(null);
    if (error) return setFail(error.message);
    setFail(null);
    setDone(`${doc.full_name ?? 'Driver'} ${approve ? 'approved' : 'turned down'}.`);
    await load();
  }

  return (
    <>
      {fail && <div className="msg bad">{fail}</div>}
      {done && <div className="msg ok">{done}</div>}

      {!queue && <p className="muted">Reading…</p>}
      {queue?.length === 0 && (
        <div className="card block">
          <h3>Nothing waiting</h3>
          <p className="muted">
            A licence appears here when a driver photographs one in the app. Your own
            never does — the queue leaves it out, and approving it would be refused
            anyway, so checking this needs a second account.
          </p>
        </div>
      )}

      {queue && queue.length > 0 && (
        <ul className="docs">
          {queue.map((d) => (
            <li key={d.storage_path} className="card doc">
              <div className="docwho">
                <strong>{d.full_name ?? '(no name)'}</strong>
                <span className="muted">
                  {d.kind.replace('_', ' ')} · sent {new Date(d.submitted_at).toLocaleDateString()}
                </span>
              </div>
              {shots[d.storage_path] ? (
                <a href={shots[d.storage_path]} target="_blank" rel="noreferrer">
                  <img src={shots[d.storage_path]} alt={`Licence sent by ${d.full_name ?? 'a driver'}`} />
                </a>
              ) : (
                <p className="muted">The photo could not be opened.</p>
              )}
              <div className="actions">
                <button disabled={busy === d.storage_path} onClick={() => void decide(d, true)}>
                  Approve
                </button>
                <button
                  className="quiet"
                  disabled={busy === d.storage_path}
                  onClick={() => void decide(d, false)}
                >
                  Turn down
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
