import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { Button } from '@/components/form';
import { authApi, type SignedIn } from '@/features/auth/api';
import { AuthPortal, type AuthMode } from '@/features/auth/AuthPortal';
import { SecurityModal } from '@/features/auth/SecurityModal';
import { TwoFactorEnrolmentScreen } from '@/features/auth/TwoFactorEnrolmentScreen';
import { portalApi } from '@/features/public/api';
import { PublicPortal } from '@/features/public/PublicPortal';
import { isStaff, needsTwoFactorEnrolment } from '@/lib/access';
import { errorMessage, onSessionExpired, setAuthToken } from '@/lib/apiClient';
import type { Catalog, UserProfile } from '@/types';

// Public visitors never download the staff screens.
const Workspace = lazy(() => import('./Workspace'));

type Surface = 'portal' | 'auth' | 'workspace';

export default function App() {
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [surface, setSurface] = useState<Surface>('portal');
  const [authMode, setAuthMode] = useState<AuthMode>('login');
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [showSecurity, setShowSecurity] = useState(false);
  const [darkMode, setDarkMode] = useState(false);

  const loadCatalog = useCallback(async () => {
    setCatalogError(null);
    try {
      setCatalog(await portalApi.catalog());
    } catch (err) {
      setCatalogError(errorMessage(err));
    }
  }, []);

  useEffect(() => {
    void loadCatalog();
  }, [loadCatalog]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

  const openAuth = (mode: AuthMode, notice: string | null = null) => {
    setAuthMode(mode);
    setAuthNotice(notice);
    setSurface('auth');
  };

  useEffect(() => {
    onSessionExpired(() => {
      setUser(null);
      setShowSecurity(false);
      openAuth('login', 'Your session has ended. Please sign in again.');
    });
    return () => onSessionExpired(null);
  }, []);

  const handleSignedIn = ({ token, user: signedIn }: SignedIn) => {
    setAuthToken(token);
    setUser(signedIn);
    setSurface(isStaff(signedIn) ? 'workspace' : 'portal');
  };

  const refreshUser = async () => {
    try {
      setUser(await authApi.me());
    } catch {
      // An expired session is handled above; otherwise keep what we have.
    }
  };

  const handleLogout = async () => {
    // Leave the screen first: signing out must work even when the server cannot be reached.
    const request = authApi.logout();
    setAuthToken(null);
    setUser(null);
    setShowSecurity(false);
    setSurface('portal');
    await request.catch(() => undefined);
  };

  if (!catalog) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 p-6 text-sm text-slate-600 dark:text-slate-400">
        {catalogError ? (
          <section className="max-w-lg rounded-xl border border-red-200 bg-white p-6 text-center shadow-sm dark:border-red-900 dark:bg-slate-900">
            <h1 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Could not connect to Meridian API
            </h1>
            <p className="mt-2 mb-4" role="alert">
              {catalogError}
            </p>
            <Button onClick={loadCatalog}>Retry</Button>
          </section>
        ) : (
          <p role="status">Loading Meridian Microfinance Platform...</p>
        )}
      </main>
    );
  }

  const toggleDark = () => setDarkMode((value) => !value);
  const securityModal = user && showSecurity && (
    <SecurityModal user={user} onClose={() => setShowSecurity(false)} onUserUpdated={refreshUser} />
  );

  if (surface === 'auth' && !user) {
    return (
      <AuthPortal
        branches={catalog.branches}
        initialMode={authMode}
        notice={authNotice}
        onCancel={() => setSurface('portal')}
        onSignedIn={handleSignedIn}
      />
    );
  }

  if (surface === 'workspace' && user && isStaff(user)) {
    if (needsTwoFactorEnrolment(user)) {
      return <TwoFactorEnrolmentScreen user={user} onComplete={refreshUser} onLogout={handleLogout} />;
    }
    return (
      <Suspense fallback={<p className="p-8 text-sm text-slate-500">Loading workspace...</p>}>
        <Workspace
          user={user}
          branches={catalog.branches}
          darkMode={darkMode}
          onToggleDark={toggleDark}
          onOpenPortal={() => setSurface('portal')}
          onOpenSecurity={() => setShowSecurity(true)}
          onLogout={handleLogout}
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
        onOpenWorkspace={() => setSurface('workspace')}
        onOpenSecurity={() => setShowSecurity(true)}
        onLogout={handleLogout}
      />
      {securityModal}
    </>
  );
}
