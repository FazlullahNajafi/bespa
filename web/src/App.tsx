import { useEffect, useState } from 'react';

import { Home } from './pages/Home';
import { Admin } from './pages/Admin';

/**
 * Two pages and a hash, rather than a router. A router is 12 KB and a dependency to
 * keep current; this site has one public page and one sign-in, and the hash survives a
 * reload and the back button, which is all a router would have bought here.
 */
export function App() {
  const [route, setRoute] = useState(() => window.location.hash);

  useEffect(() => {
    const on = () => setRoute(window.location.hash);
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
