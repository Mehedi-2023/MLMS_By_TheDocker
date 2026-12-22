import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { Button } from '@/components/form';
import { authApi, type SignedIn } from '@/features/auth/api';
import { AdminLoginPage } from '@/features/auth/AdminLoginPage';
import { AuthPortal, type AuthMode } from '@/features/auth/AuthPortal';
import { SecurityModal } from '@/features/auth/SecurityModal';
import { portalApi } from '@/features/public/api';
import { PublicPortal } from '@/features/public/PublicPortal';
import { isStaff } from '@/lib/access';
import { ApiError, errorMessage, onSessionExpired, setSignedIn } from '@/lib/apiClient';
import { usePath } from '@/lib/usePath';
import type { Catalog, UserProfile } from '@/types';

// Public visitors never download the staff screens.
const Workspace = lazy(() => import('./Workspace'));

const ADMIN_PATH = '/admin';

const isAdminPath = (path: string) => path === ADMIN_PATH || path.startsWith(`${ADMIN_PATH}/`);

export default function App() {
  const { path, navigate } = usePath();
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [startError, setStartError] = useState<string | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [showSecurity, setShowSecurity] = useState(false);
  const [darkMode, setDarkMode] = useState(false);

  const start = useCallback(async () => {
    setStartError(null);
    try {
      const [loaded, current] = await Promise.all([portalApi.catalog(), authApi.current()]);
      setSignedIn(current.user !== null);
      setUser(current.user);
      setCatalog(loaded);
    } catch (err) {
      setStartError(errorMessage(err));
    }
  }, []);

  useEffect(() => {
    void start();
  }, [start]);

  // If this fails, the lists already on screen stay usable.
  const refreshCatalog = () => void portalApi.catalog().then(setCatalog, () => undefined);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

  // Staff and customers have separate sign-in pages.
  const signInPath = user && isStaff(user) ? ADMIN_PATH : '/login';

  useEffect(() => {
    onSessionExpired(() => {
      setUser(null);
      setShowSecurity(false);
      setAuthNotice('Your session has ended. Please sign in again.');
      // Admin addresses show the admin sign-in themselves, then return to the same screen.
      if (!isAdminPath(window.location.pathname)) navigate(signInPath);
    });
    return () => onSessionExpired(null);
  }, [navigate, signInPath]);

  const onAuthPage = path === '/login' || path === '/register';
  const wrongPage = user !== null && (onAuthPage || (isAdminPath(path) && !isStaff(user)));
  useEffect(() => {
    if (wrongPage) navigate(user && isStaff(user) ? ADMIN_PATH : '/', { replace: true });
  }, [wrongPage, user, navigate]);

  const openAuth = (mode: AuthMode) => {
    setAuthNotice(null);
    navigate(`/${mode}`);
  };

  const handleSignedIn = ({ user: signedIn }: SignedIn) => {
    setSignedIn(true);
    setAuthNotice(null);
    setUser(signedIn);
    if (!isStaff(signedIn)) navigate('/', { replace: true });
    else if (!isAdminPath(path)) navigate(ADMIN_PATH, { replace: true });
  };

  const handleLogout = async () => {
    const request = authApi.logout();
    setSignedIn(false);
    setUser(null);
    setShowSecurity(false);
    setAuthNotice(null);
    navigate(signInPath === ADMIN_PATH ? ADMIN_PATH : '/');
    try {
      await request;
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) return; // Already signed out.
      setAuthNotice('The server could not be reached, so this browser may still be signed in. Sign in and out again.');
      navigate(signInPath);
    }
  };

  if (!catalog) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 p-6 text-sm text-slate-600 dark:text-slate-400">
        {startError ? (
          <section className="max-w-lg rounded-xl border border-red-200 bg-white p-6 text-center shadow-sm dark:border-red-900 dark:bg-slate-900">
            <h1 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Could not connect to Meridian API
            </h1>
            <p className="mt-2 mb-4" role="alert">
              {startError}
            </p>
            <Button onClick={start}>Retry</Button>
          </section>
        ) : (
          <p role="status">Loading Meridian Microfinance Platform...</p>
        )}
      </main>
    );
  }

  const toggleDark = () => setDarkMode((value) => !value);
  const securityModal = user && showSecurity && (
    <SecurityModal user={user} onClose={() => setShowSecurity(false)} />
  );

  if (!user && isAdminPath(path)) {
    return <AdminLoginPage notice={authNotice} onCancel={() => navigate('/')} onSignedIn={handleSignedIn} />;
  }

  if (!user && onAuthPage) {
    return (
      <AuthPortal
        branches={catalog.branches}
        mode={path === '/register' ? 'register' : 'login'}
        onModeChange={openAuth}
        notice={authNotice}
        onCancel={() => navigate('/')}
        onSignedIn={handleSignedIn}
      />
    );
  }

  if (user && isStaff(user) && isAdminPath(path)) {
    return (
      <Suspense fallback={<p className="p-8 text-sm text-slate-500">Loading workspace...</p>}>
        <Workspace
          user={user}
          branches={catalog.branches}
          view={path.slice(ADMIN_PATH.length + 1)}
          onNavigate={(view) => navigate(`${ADMIN_PATH}/${view}`)}
          darkMode={darkMode}
          onToggleDark={toggleDark}
          onOpenPortal={() => navigate('/')}
          onOpenSecurity={() => setShowSecurity(true)}
          onLogout={handleLogout}
          onCatalogChanged={refreshCatalog}
        />
        {securityModal}
      </Suspense>
    );
  }

  return (
    <>
      <PublicPortal
        catalog={catalog}
        user={user}
        darkMode={darkMode}
        onToggleDark={toggleDark}
        onOpenAuth={openAuth}
        onOpenWorkspace={() => navigate(ADMIN_PATH)}
        onOpenSecurity={() => setShowSecurity(true)}
        onLogout={handleLogout}
      />
      {securityModal}
    </>
  );
}
