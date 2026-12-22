import { useCallback, useEffect, useState } from 'react';

const currentPath = () => window.location.pathname.replace(/\/+$/, '') || '/';

/** The page address. Production must serve index.html for every path outside /api/. */
export function usePath() {
  const [path, setPath] = useState(currentPath);

  useEffect(() => {
    const update = () => setPath(currentPath());
    window.addEventListener('popstate', update);
    return () => window.removeEventListener('popstate', update);
  }, []);

  const navigate = useCallback((to: string, { replace = false } = {}) => {
    if (to === currentPath()) return;
    window.history[replace ? 'replaceState' : 'pushState'](null, '', to);
    setPath(currentPath());
    window.scrollTo(0, 0);
  }, []);

  return { path, navigate };
}
