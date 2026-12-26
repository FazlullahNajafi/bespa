import { useEffect, useState } from 'react';

import { Home } from './pages/Home';
import { Admin } from './pages/Admin';

/**
 * Two pages and a hash, rather than a router. A router is 12 KB and a dependency to
 * keep current; this site has one public page and one sign-in, and the hash survives a
 * reload and the back button, which is all a router would have bought here.
 */
/**
 * `?admin=1` as well as `#admin`, because Google's redirect comes back with Supabase's
 * tokens occupying the hash. Without this the reader lands on the public page after a
 * successful sign-in, which reads as a failure.
 */
function wantsAdmin(): boolean {
  return (
    window.location.hash === '#admin' ||
    new URLSearchParams(window.location.search).has('admin')
  );
}

export function App() {
  const [route, setRoute] = useState(() => (wantsAdmin() ? '#admin' : window.location.hash));

  useEffect(() => {
    const on = () => setRoute(wantsAdmin() ? '#admin' : window.location.hash);
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);

  const go = (hash: string) => {
    window.location.hash = hash;
    setRoute(hash);
    window.scrollTo(0, 0);
  };

  return route === '#admin' ? (
    <Admin onHome={() => go('')} />
  ) : (
    <Home onAdmin={() => go('#admin')} />
  );
}
