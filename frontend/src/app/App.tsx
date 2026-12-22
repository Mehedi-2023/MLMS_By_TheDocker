import { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  ClipboardCheck,
  FileText,
  Globe,
  Landmark,
  LogOut,
  Mail,
  Menu,
  Moon,
  Shield,
  ShieldAlert,
  Sun,
  UserCog,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { AnalyticsDashboard } from '@/features/analytics/AnalyticsDashboard';
import { ApiDocsView } from '@/features/api-docs/ApiDocsView';
import { AuditLogsView } from '@/features/audit-logs/AuditLogsView';
import { AuthPortal } from '@/features/auth/AuthPortal';
import { EmailAlertsView } from '@/features/notifications/EmailAlertsView';
import { FieldCollectionView } from '@/features/repayments/FieldCollectionView';
import { FinancialStatementsView } from '@/features/accounting/FinancialStatementsView';
import { LoanWorkflowView } from '@/features/loans/LoanWorkflowView';
import { MembersKycView } from '@/features/members/MembersKycView';
import { PublicPortal } from '@/features/public/PublicPortal';
import { ReportsComplianceView } from '@/features/reports/ReportsComplianceView';
import { SecurityModal } from '@/features/auth/SecurityModal';
import { UserManagementView } from '@/features/users/UserManagementView';
import { apiRequest, setAuthToken, subscribeAnalyticsStream } from '@/lib/apiClient';
import type {
  ActiveView,
  AnalyticsDashboardData,
  AuthStatusResponse,
  UserProfile,
  UserRole,
} from '@/types';

interface NavItem {
  id: ActiveView;
  label: string;
  icon: typeof BarChart3;
  roles: UserRole[];
}

const NAV_ITEMS: NavItem[] = [
  {
    id: 'dashboard',
    label: 'Analytics Dashboard',
    icon: BarChart3,
    roles: [
      'Administrator',
      'Loan Officer',
      'Approving Officer',
      'Field Officer',
      'Cashier / Collection Staff',
    ],
  },
  {
    id: 'field-collection',
    label: 'Field Collection',
    icon: Wallet,
    roles: ['Administrator', 'Field Officer', 'Cashier / Collection Staff'],
  },
  {
    id: 'members',
    label: 'Members & KYC',
    icon: Users,
    roles: ['Administrator', 'Loan Officer', 'Approving Officer', 'Field Officer'],
  },
  {
    id: 'loans',
    label: 'Loans & Approvals',
    icon: ClipboardCheck,
    roles: [
      'Administrator',
      'Loan Officer',
      'Approving Officer',
      'Cashier / Collection Staff',
    ],
  },
  {
    id: 'statements',
    label: 'Financial Statements',
    icon: Landmark,
    roles: [
      'Administrator',
      'Loan Officer',
      'Approving Officer',
      'Cashier / Collection Staff',
    ],
  },
  {
    id: 'reports',
    label: 'PDF & Compliance',
    icon: FileText,
    roles: [
      'Administrator',
      'Loan Officer',
      'Approving Officer',
      'Cashier / Collection Staff',
    ],
  },
  {
    id: 'alerts',
    label: 'Email Alerts',
    icon: Mail,
    roles: ['Administrator', 'Loan Officer', 'Field Officer'],
  },
  {
    id: 'users',
    label: 'User Management',
    icon: UserCog,
    roles: ['Administrator'],
  },
  {
    id: 'audit-logs',
    label: 'Audit Logs',
    icon: Shield,
    roles: ['Administrator', 'Approving Officer'],
  },
  {
    id: 'api-docs',
    label: 'API Docs & Django',
    icon: BookOpen,
    roles: [
      'Administrator',
      'Loan Officer',
      'Approving Officer',
      'Field Officer',
      'Cashier / Collection Staff',
    ],
  },
];

export default function App() {
  const [authStatus, setAuthStatus] = useState<AuthStatusResponse | null>(null);
  const [authStatusError, setAuthStatusError] = useState<string | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [surfaceMode, setSurfaceMode] = useState<'portal' | 'auth' | 'workspace'>('portal');
  const [authInitialMode, setAuthInitialMode] = useState<'bootstrap' | 'login' | 'register'>('login');
  const [activeView, setActiveView] = useState<ActiveView>('dashboard');
  const [analytics, setAnalytics] = useState<AnalyticsDashboardData | null>(null);
  const [loadingAnalytics, setLoadingAnalytics] = useState(false);
  const [sseConnected, setSseConnected] = useState(false);
  const [showSecurityModal, setShowSecurityModal] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(false);

  const loadAuthStatus = useCallback(async () => {
    setAuthStatusError(null);
    try {
      const status = await apiRequest<AuthStatusResponse>('/auth/status');
      setAuthStatus(status);
    } catch (error) {
      setAuthStatusError(
        error instanceof Error ? error.message : 'Unable to connect to the API server.'
      );
    }
  }, []);

  useEffect(() => {
    void loadAuthStatus();
  }, [loadAuthStatus]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

  const loadAnalytics = useCallback(async () => {
    setLoadingAnalytics(true);
    try {
      const data = await apiRequest<AnalyticsDashboardData>('/analytics/dashboard');
      setAnalytics(data);
    } catch {
      // ignore if signed out
    } finally {
      setLoadingAnalytics(false);
    }
  }, []);

  useEffect(() => {
    if (!user || user.role === 'Borrower / Client') return;
    loadAnalytics();
    const unsubscribe = subscribeAnalyticsStream(
      (eventType) => {
        if (eventType !== 'connected') {
          loadAnalytics();
        }
      },
      (connected) => setSseConnected(connected)
    );
    return unsubscribe;
  }, [user, loadAnalytics]);

  const handleAuthenticated = (loggedUser: UserProfile, token: string) => {
    setAuthToken(token);
    setUser(loggedUser);
    if (loggedUser.role === 'Borrower / Client') {
      setSurfaceMode('portal');
      return;
    }
    if (loggedUser.role === 'Field Officer') {
      setActiveView('field-collection');
    } else {
      setActiveView('dashboard');
    }
    setSurfaceMode('workspace');
  };

  const refreshCurrentUser = async () => {
    const res = await apiRequest<{ user: UserProfile }>('/auth/me');
    setUser(res.user);
  };

  const handleLogout = async () => {
    try {
      await apiRequest('/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    } finally {
      setAuthToken(null);
      setUser(null);
      setAnalytics(null);
      setSseConnected(false);
      setSurfaceMode('portal');
      await loadAuthStatus();
    }
  };

  const handleOpenAuth = (mode: 'login' | 'register' | 'bootstrap') => {
    setAuthInitialMode(mode);
    setSurfaceMode('auth');
  };

  if (!authStatus) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 p-6 text-sm text-slate-600 dark:text-slate-400">
        {authStatusError ? (
          <section className="max-w-lg rounded-xl border border-red-200 bg-white p-6 text-center shadow-sm dark:border-red-900 dark:bg-slate-900">
            <h1 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Could not connect to Meridian API
            </h1>
            <p className="mt-2" role="alert">{authStatusError}</p>
            <p className="mt-2">Make sure the API server is running, then retry.</p>
            <button
              className="mt-4 rounded-lg bg-blue-600 px-4 py-2 font-medium text-white hover:bg-blue-700"
              onClick={() => void loadAuthStatus()}
              type="button"
            >
              Retry
            </button>
          </section>
        ) : (
          <p role="status">Loading Meridian Microfinance Platform...</p>
        )}
      </main>
    );
  }

  if (surfaceMode === 'auth' && !user) {
    return (
      <AuthPortal
        status={authStatus}
        initialMode={authInitialMode}
        onCancel={() => setSurfaceMode('portal')}
        onAuthenticated={handleAuthenticated}
        onRefreshStatus={loadAuthStatus}
      />
    );
  }

  if (!user || user.role === 'Borrower / Client' || surfaceMode === 'portal') {
    return (
      <>
        <PublicPortal
          user={user}
          darkMode={darkMode}
          onToggleDark={() => setDarkMode((prev) => !prev)}
          onOpenAuth={handleOpenAuth}
          onOpenWorkspace={() => {
            if (user && user.role !== 'Borrower / Client') {
              setSurfaceMode('workspace');
            }
          }}
          onOpenSecurity={() => setShowSecurityModal(true)}
          onLogout={handleLogout}
        />
        {user && showSecurityModal && (
          <SecurityModal
            user={user}
            onClose={() => setShowSecurityModal(false)}
            onUserUpdated={refreshCurrentUser}
          />
        )}
      </>
    );
  }

  const allowedNav = NAV_ITEMS.filter((item) => item.roles.includes(user.role));
  const currentNavLabel =
    NAV_ITEMS.find((n) => n.id === activeView)?.label || 'Analytics Dashboard';

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shrink-0">
        <div className="h-16 px-6 flex items-center border-b border-slate-200 dark:border-slate-800">
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap">
            Meridian MLMS
          </span>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {allowedNav.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveView(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-teal-50 dark:bg-teal-950/50 text-teal-800 dark:text-teal-300'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 dark:border-slate-800 text-xs">
          <div className="font-medium text-slate-900 dark:text-slate-100 truncate">
            {user.fullName}
          </div>
          <div className="text-slate-500 dark:text-slate-400 truncate mt-0.5">
            {user.role}
          </div>
          <div className="text-slate-400 dark:text-slate-500 truncate mt-0.5">
            {user.branchName || 'Headquarters'}
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/50"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-64 max-w-full bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col z-10">
            <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200 dark:border-slate-800">
              <span className="font-display text-lg font-bold">Meridian MLMS</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 rounded-lg text-slate-500"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
              {allowedNav.map((item) => {
                const Icon = item.icon;
                const active = activeView === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveView(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-medium ${
                      active
                        ? 'bg-teal-50 dark:bg-teal-950/50 text-teal-800 dark:text-teal-300'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar Contract: Breadcrumb Left / Actions Right */}
        <header className="h-16 px-4 sm:px-8 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Open menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
              Meridian / <span className="text-slate-900 dark:text-slate-100 font-medium">{currentNavLabel}</span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setSurfaceMode('portal')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              <Globe className="h-3.5 w-3.5 text-slate-500" />
              <span className="hidden sm:inline">Public Website</span>
            </button>

            <button
              type="button"
              onClick={() => setShowSecurityModal(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              <Shield className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" />
              <span>{user.twoFactorEnabled ? '2FA Active' : 'Enroll 2FA'}</span>
            </button>

            <button
              type="button"
              onClick={() => setDarkMode((prev) => !prev)}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
              aria-label="Toggle theme"
            >
              {darkMode ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-medium hover:opacity-90 whitespace-nowrap shrink-0"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-[1440px] w-full mx-auto space-y-6">
          {!user.twoFactorEnabled && (
            <div className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/80 dark:bg-amber-950/30 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-xs text-amber-900 dark:text-amber-200">
                <ShieldAlert className="h-4 w-4 shrink-0 text-amber-600" />
                <span>
                  Two-factor authentication is required by policy for all staff accounts. Enroll your
                  authenticator app now to secure your session.
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowSecurityModal(true)}
                className="px-3.5 py-1.5 rounded-lg bg-amber-700 hover:bg-amber-800 text-white text-xs font-medium whitespace-nowrap shrink-0"
              >
                Set Up 2FA
              </button>
            </div>
          )}

          {activeView === 'dashboard' && (
            <AnalyticsDashboard
              data={analytics}
              loading={loadingAnalytics}
              sseConnected={sseConnected}
              user={user}
              onRefresh={loadAnalytics}
              onNavigate={(v) => setActiveView(v)}
            />
          )}

          {activeView === 'field-collection' && (
            <FieldCollectionView user={user} onPortfolioChanged={loadAnalytics} />
          )}

          {activeView === 'members' && (
            <MembersKycView
              user={user}
              branches={authStatus.branches}
              onPortfolioChanged={loadAnalytics}
            />
          )}

          {activeView === 'loans' && (
            <LoanWorkflowView user={user} onPortfolioChanged={loadAnalytics} />
          )}

          {activeView === 'statements' && <FinancialStatementsView />}

          {activeView === 'reports' && <ReportsComplianceView />}

          {activeView === 'alerts' && <EmailAlertsView user={user} />}

          {activeView === 'users' && user.role === 'Administrator' && (
            <UserManagementView currentUser={user} branches={authStatus.branches} />
          )}

          {activeView === 'audit-logs' &&
            ['Administrator', 'Approving Officer'].includes(user.role) && (
              <AuditLogsView user={user} />
            )}

          {activeView === 'api-docs' && <ApiDocsView />}
        </main>
      </div>

      {showSecurityModal && (
        <SecurityModal
          user={user}
          onClose={() => setShowSecurityModal(false)}
          onUserUpdated={refreshCurrentUser}
        />
      )}
    </div>
  );
}
