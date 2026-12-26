import { useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';

import { Brand } from '../brand';
import { supabase } from '../supabase';

/**
 * Super-administrator sign-in.
 *
 * **The role is checked against the database, never against the browser.** Signing in
 * proves who somebody is; it says nothing about what they may do. The check below is a
 * courtesy to the person — it tells them plainly that this page is not for them
 * instead of showing an empty one — and it is not the security boundary. That lives in
 * row-level security: `has_role('super_admin')` short-circuits `admins_geo`, so the
 * database refuses a non-administrator whatever this page chooses to render.
 *
 * Somebody who signs in without the role is signed back out. Leaving a live session
 * behind on a page marked "administrator" invites them to go looking.
 */
export function Admin({ onHome }: { onHome: () => void }) {
  const [session, setSession] = useState<Session | null>(null);
  const [roles, setRoles] = useState<string[] | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setReady(true);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session) {
      setRoles(null);
      return;
    }
    let dropped = false;
    void (async () => {
      const { data, error: e } = await supabase
        .from('profiles')
        .select('roles')
        .eq('id', session.user.id)
        .single();
      if (dropped) return;
      if (e) {
        setError('Could not read your account. Try again.');
        setRoles([]);
        return;
      }
      const held: string[] = data?.roles ?? [];
      setRoles(held);
      if (!held.includes('super_admin')) {
        await supabase.auth.signOut();
        setError('That account is not a super administrator.');
      }
    })();
    return () => {
      dropped = true;
    };
  }, [session]);

  /**
   * Where Google sends the browser back.
   *
   * `?admin=1` rather than `#admin`, and that is not a style choice: Supabase returns
   * its tokens in the hash fragment, so a hash route would be overwritten the moment
   * the redirect lands and the reader would be dropped on the public page, signed in,
   * wondering what happened. A query parameter survives both the implicit and the PKCE
   * flow. `BASE_URL` is `/bespa/` on Pages and `/` locally, so this works in both.
   */
  const backHere = `${window.location.origin}${import.meta.env.BASE_URL}?admin=1`;

  async function withGoogle() {
    setBusy(true);
    setError(null);
    const { error: e3 } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: backHere },
    });
    if (e3) {
      setBusy(false);
      setError('Google sign-in is not available right now.');
    }
    // On success the browser leaves this page, so there is nothing to clean up.
  }

  async function signIn(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error: e2 } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    setBusy(false);
    if (e2) {
      // GoTrue's own wording is for developers. These two are the ones a person
      // actually hits, and the rest are not worth guessing at.
      setError(
        e2.message.toLowerCase().includes('not confirmed')
          ? 'Confirm your email address first — the code was sent when the account was made.'
          : 'That email and password do not match an account.',
      );
      return;
    }
    setPassword('');
  }

  if (!ready) return null;

  const admin = Boolean(session && roles?.includes('super_admin'));

  return (
    <div className="wrap">
      <header className="top">
        <Brand />
        <nav>
          <a
            href="#home"
            onClick={(ev) => {
              ev.preventDefault();
              onHome();
            }}
          >
            Back to the site
          </a>
        </nav>
      </header>

      {admin ? (
        <div className="panel">
          <h2>Signed in</h2>
          <p className="sub">{session?.user.email}</p>
          <div className="msg ok">
            Super administrator. The database grants this account every geo unit through
            <code> has_role('super_admin')</code>.
          </div>
          <p style={{ color: 'var(--ink-soft)', fontSize: 15 }}>
            No administration tools are built here yet. The driver review queue, admin
            grants and the places and gallery moderation lists are the three that are
            worth building, and each is deliberately absent rather than half-done.
          </p>
          <button className="quiet" onClick={() => void supabase.auth.signOut()}>
            Sign out
          </button>
        </div>
      ) : (
        <form className="panel" onSubmit={signIn}>
          <h2>Administrator</h2>
          <p className="sub">This sign-in is for people who run Bespa, not for villagers.</p>
          {error && <div className="msg bad">{error}</div>}
          <label htmlFor="email">Email</label>
          <input
            id="email"
            type="email"
            autoComplete="username"
            value={email}
            onChange={(ev) => setEmail(ev.target.value)}
            required
          />
          <label htmlFor="password">Password</label>
          <input
            id="password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(ev) => setPassword(ev.target.value)}
            required
          />
          <button type="submit" disabled={busy}>
            {busy ? 'Signing in…' : 'Sign in'}
          </button>
          <div className="or">or</div>
          <button type="button" className="quiet" disabled={busy} onClick={() => void withGoogle()}>
            Continue with Google
          </button>
          <p className="hint">
            Use Google if that is how you sign in to the app — an account created that
            way has no password.
          </p>
        </form>
      )}
    </div>
  );
}
