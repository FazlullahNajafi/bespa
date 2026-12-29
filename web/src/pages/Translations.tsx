import { useCallback, useEffect, useMemo, useState } from 'react';

import { supabase } from '../supabase';
import { speak, stopSpeaking } from '../speak';

/**
 * The translation dashboard.
 *
 * Purgi is at 18% in Latin, 1% in Perso-Arabic and 0% in Tibetan, and the person who
 * can fix that lives in Kargil while the spreadsheet round-trip needs the laptop this
 * repository is on. So a phrase typed here goes straight into `translations`, and the
 * app lays that table over its bundled strings at launch.
 *
 * Nothing typed here can blank a screen. No row means the bundled string, and no
 * bundled string means English — which is why clearing a box deletes the row rather
 * than storing an empty one.
 *
 * The placeholder warning below is a courtesy. `admin_set_translation` refuses the same
 * thing in the database, because a check that lives in a page is one an RPC call walks
 * straight past.
 */

const LOCALES: [string, string][] = [
  ['ur', 'Urdu'],
  ['bft-Latn', 'Purgi · Latin'],
  ['bft-Arab', 'Purgi · Perso-Arabic'],
  ['bft-Tibt', 'Purgi · Tibetan'],
];

type Row = {
  key: string; english: string; note: string | null; placeholders: string[];
  text: string | null; updated_at: string | null; updated_by_name: string | null;
};
type Progress = { locale: string; done: number; total: number };

/** What the speaker button can honestly claim for each locale; see `speak.ts`. */
const VOICE_NOTE: Record<string, string> = {
  ur: 'Read by an Urdu voice.',
  'bft-Arab': 'No Purgi voice exists. An Urdu voice reads the same letters by Urdu rules — close enough to catch a wrong vowel, nowhere near a Purgi speaker.',
  'bft-Latn': 'No Purgi voice exists. An English or Hindi voice reads the spelling by its own rules — useful for rhythm and syllables, not pronunciation.',
  'bft-Tibt': 'No voice can read Tibetan script in a browser.',
};

function missingPlaceholders(row: Row, draft: string): string[] {
  if (!draft.trim()) return [];
  return row.placeholders.filter((p) => !draft.includes(`{{${p}}}`));
}

export function Translations() {
  const [heard, setHeard] = useState<string | null>(null);
  const [locale, setLocale] = useState('bft-Latn');
  const [q, setQ] = useState('');
  const [missingOnly, setMissingOnly] = useState(false);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [progress, setProgress] = useState<Progress[]>([]);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState<string | null>(null);
  const [saved, setSaved] = useState<Record<string, boolean>>({});
  const [fail, setFail] = useState<string | null>(null);

  const load = useCallback(async () => {
    setRows(null);
    const [list, prog] = await Promise.all([
      supabase.rpc('admin_list_translations', {
        loc: locale, q: q || null, missing_only: missingOnly,
      }),
      supabase.rpc('admin_translation_progress'),
    ]);
    if (list.error) return setFail(list.error.message);
    if (prog.error) return setFail(prog.error.message);
    setFail(null);
    const data = list.data as Row[];
    setRows(data);
    setProgress(prog.data as Progress[]);
    setDrafts(Object.fromEntries(data.map((r) => [r.key, r.text ?? ''])));
    setSaved({});
  }, [locale, q, missingOnly]);

  useEffect(() => { void load(); }, [load]);

  const here = useMemo(
    () => progress.find((p) => p.locale === locale),
    [progress, locale],
  );

  async function save(row: Row) {
    const draft = drafts[row.key] ?? '';
    if ((row.text ?? '') === draft.trim()) return;      // nothing changed
    setSaving(row.key);
    const { error } = await supabase.rpc('admin_set_translation', {
      k: row.key, loc: locale, phrase: draft,
    });
    setSaving(null);
    if (error) return setFail(`${row.key}: ${error.message}`);
    setFail(null);
    setSaved((s) => ({ ...s, [row.key]: true }));
    // The row is updated in place rather than reloading the list: a translator working
    // down 833 keys should not have the page jump back to the top on every save.
    setRows((rs) => rs && rs.map((r) =>
      r.key === row.key ? { ...r, text: draft.trim() || null } : r));
    setProgress((ps) => ps.map((p) => p.locale !== locale ? p : {
      ...p,
      done: p.done + (draft.trim() ? ((row.text ?? '') ? 0 : 1) : ((row.text ?? '') ? -1 : 0)),
    }));
  }

  return (
    <>
      {fail && <div className="msg bad">{fail}</div>}

      <div className="card block">
        <h3>Translating into {LOCALES.find(([c]) => c === locale)?.[1]}</h3>
        <p className="muted">{VOICE_NOTE[locale]}</p>
        {heard && <p className="muted">Heard with {heard}</p>}
        {here && (
          <>
            <p className="muted">
              {here.done} of {here.total} phrases done
              {here.total > 0 && ` · ${Math.round((here.done / here.total) * 100)}%`}
            </p>
            <div className="bar"><div style={{ width: `${here.total ? (here.done / here.total) * 100 : 0}%` }} /></div>
          </>
        )}

        <div className="tabs" style={{ marginTop: 16 }}>
          {LOCALES.map(([code, label]) => (
            <button
              key={code}
              className={locale === code ? 'tab on' : 'tab'}
              onClick={() => { stopSpeaking(); setHeard(null); setLocale(code); }}
            >
              {label}
              {(() => {
                const p = progress.find((x) => x.locale === code);
                return p ? <span className="count">{p.done}</span> : null;
              })()}
            </button>
          ))}
        </div>

        <div className="row">
          <input
            placeholder="Search the key or the English"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            aria-label="Search phrases"
          />
          <label className="check">
            <input
              type="checkbox"
              checked={missingOnly}
              onChange={(e) => setMissingOnly(e.target.checked)}
            />
            Only the ones left
          </label>
        </div>
      </div>

      {!rows && <p className="muted">Reading…</p>}
      {rows?.length === 0 && <p className="muted">Nothing matches that.</p>}

      {rows && rows.length > 0 && (
        <ul className="phrases">
          {rows.map((row) => {
            const draft = drafts[row.key] ?? '';
            const missing = missingPlaceholders(row, draft);
            return (
              <li key={row.key} className="card phrase">
                <div className="en">{row.english}</div>
                <div className="muted keyline">
                  {row.key}
                  {row.note && <> · {row.note}</>}
                  {row.placeholders.length > 0 && (
                    <> · keep {row.placeholders.map((p) => <code key={p}>{`{{${p}}}`}</code>)}</>
                  )}
                </div>
                <textarea
                  value={draft}
                  rows={2}
                  dir={locale === 'ur' || locale === 'bft-Arab' ? 'rtl' : 'ltr'}
                  placeholder="Type the translation, or leave it empty"
                  onChange={(e) => setDrafts((d) => ({ ...d, [row.key]: e.target.value }))}
                  onBlur={() => void save(row)}
                  aria-label={`Translation of: ${row.english}`}
                />
                <div className="phrasefoot">
                  <button
                    type="button"
                    className="hear"
                    disabled={!draft.trim() || locale === 'bft-Tibt'}
                    title={VOICE_NOTE[locale]}
                    onClick={async () => {
                      const said = await speak(draft, locale);
                      setHeard(
                        said.ok
                          ? said.exact
                            ? `${said.voice}`
                            : `${said.voice} — a stand-in, not ${LOCALES.find(([c]) => c === locale)?.[1]}`
                          : said.why === 'no-voice'
                            ? 'No voice installed that can attempt this.'
                            : said.why === 'unsupported'
                              ? 'This browser cannot speak.'
                              : null,
                      );
                    }}
                    aria-label={`Hear this phrase: ${row.english}`}
                  >
                    {/* Material Symbols volume_up, on its own 0 -960 960 960 viewBox.
                        A speaker is understood without a word, which matters in a list
                        of 827 rows where the word would be repeated 827 times. */}
                    <svg viewBox="0 -960 960 960" width="18" height="18" aria-hidden="true">
                      <path
                        fill="currentColor"
                        d="M560-131v-82q90-26 145-100t55-168q0-94-55-168T560-749v-82q124 28 202 125.5T840-481q0 127-78 224.5T560-131ZM120-360v-240h160l200-200v640L280-360H120Zm440 40v-322q47 22 73.5 66t26.5 96q0 51-26.5 94.5T560-320ZM400-606l-86 86H200v80h114l86 86v-252ZM300-480Z"
                      />
                    </svg>
                  </button>
                  {missing.length > 0 && (
                    <span className="warn">
                      keeps no {missing.map((m) => `{{${m}}}`).join(', ')} — it will be refused
                    </span>
                  )}
                  {saving === row.key && <span className="muted">saving…</span>}
                  {saved[row.key] && saving !== row.key && <span className="ok">saved</span>}
                  {!saved[row.key] && row.updated_by_name && (
                    <span className="muted">last by {row.updated_by_name}</span>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
