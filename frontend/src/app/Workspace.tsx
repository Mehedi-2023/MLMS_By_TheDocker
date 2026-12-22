import { useState } from 'react';
import { Globe, LogOut, Menu, Moon, Shield, Sun, X } from 'lucide-react';
import { FinancialStatementsView } from '@/features/accounting/FinancialStatementsView';
import { AnalyticsDashboard } from '@/features/analytics/AnalyticsDashboard';
import { usePortfolioAnalytics } from '@/features/analytics/usePortfolioAnalytics';
import { AuditLogsView } from '@/features/audit-logs/AuditLogsView';
import { BranchesView } from '@/features/branches/BranchesView';
import { LoanProductsView } from '@/features/loan-products/LoanProductsView';
import { LoanWorkflowView } from '@/features/loans/LoanWorkflowView';
import { MembersKycView } from '@/features/members/MembersKycView';
import { EmailAlertsView } from '@/features/notifications/EmailAlertsView';
import { FieldCollectionView } from '@/features/repayments/FieldCollectionView';
import { ReportsComplianceView } from '@/features/reports/ReportsComplianceView';
import { UserManagementView } from '@/features/users/UserManagementView';
import type { ActiveView, Branch, UserProfile } from '@/types';
import { NAV_ITEMS, type NavItem } from './navigation';

interface WorkspaceProps {
  user: UserProfile;
  branches: Branch[];
  /** Screen named in the address; empty or not allowed opens the first screen of the role. */
  view: string;
  onNavigate: (view: ActiveView) => void;
  darkMode: boolean;
  onToggleDark: () => void;
  onOpenPortal: () => void;
  onOpenSecurity: () => void;
  onLogout: () => void;
  onCatalogChanged: () => void;
}

const HEADER_BUTTON =
  'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0';

export default function Workspace({
  user,
  branches,
  view,
  onNavigate,
  darkMode,
  onToggleDark,
  onOpenPortal,
  onOpenSecurity,
  onLogout,
  onCatalogChanged,
}: WorkspaceProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const analytics = usePortfolioAnalytics(true);
  const refreshAnalytics = () => void analytics.refresh();

  const allowed = NAV_ITEMS.filter((item) => item.roles.includes(user.role));
  const home: ActiveView = user.role === 'Field Officer' ? 'field-collection' : 'dashboard';
  const current = allowed.find((item) => item.id === view) ?? allowed.find((item) => item.id === home) ?? allowed[0];
  const open = (next: ActiveView) => {
    onNavigate(next);
    setMenuOpen(false);
  };

  const renderView = () => {
    switch (current.id) {
      case 'dashboard':
        return <AnalyticsDashboard {...analytics} user={user} onRefresh={refreshAnalytics} onNavigate={open} />;
      case 'field-collection':
        return <FieldCollectionView user={user} onPortfolioChanged={refreshAnalytics} />;
      case 'members':
        return <MembersKycView user={user} branches={branches} onPortfolioChanged={refreshAnalytics} />;
      case 'loans':
        return <LoanWorkflowView user={user} onPortfolioChanged={refreshAnalytics} />;
      case 'statements':
        return <FinancialStatementsView />;
      case 'reports':
        return <ReportsComplianceView />;
      case 'alerts':
        return <EmailAlertsView user={user} />;
      case 'branches':
        return (
          <BranchesView
            onChanged={() => {
              onCatalogChanged();
              refreshAnalytics();
            }}
          />
        );
      case 'loan-products':
        return <LoanProductsView onChanged={onCatalogChanged} />;
      case 'users':
        return <UserManagementView currentUser={user} branches={branches} />;
      case 'audit-logs':
        return <AuditLogsView user={user} />;
    }
  };

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <aside className="hidden lg:flex lg:w-64 lg:flex-col border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shrink-0">
        <div className="h-16 px-6 flex items-center border-b border-slate-200 dark:border-slate-800">
          <span className="font-display text-lg font-bold tracking-tight whitespace-nowrap">Meridian MLMS</span>
        </div>
        <Navigation items={allowed} activeView={current.id} onSelect={open} />
        <div className="p-4 border-t border-slate-200 dark:border-slate-800 text-xs">
          <div className="font-medium truncate">{user.full_name}</div>
          <div className="text-slate-500 dark:text-slate-400 truncate mt-0.5">{user.role}</div>
          <div className="text-slate-400 dark:text-slate-500 truncate mt-0.5">{user.branch_name || 'Headquarters'}</div>
        </div>
      </aside>

      {menuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-950/50" onClick={() => setMenuOpen(false)} />
          <aside className="relative w-64 max-w-full bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col z-10">
            <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200 dark:border-slate-800">
              <span className="font-display text-lg font-bold">Meridian MLMS</span>
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                aria-label="Close menu"
                className="p-1.5 rounded-lg text-slate-500"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <Navigation items={allowed} activeView={current.id} onSelect={open} />
          </aside>
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 px-4 sm:px-8 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Open menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
              Meridian / <span className="text-slate-900 dark:text-slate-100 font-medium">{current.label}</span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button type="button" onClick={onOpenPortal} aria-label="Public website" className={HEADER_BUTTON}>
              <Globe className="h-3.5 w-3.5 text-slate-500" />
              <span className="hidden sm:inline">Public Website</span>
            </button>
            <button type="button" onClick={onOpenSecurity} aria-label="Account security" className={HEADER_BUTTON}>
              <Shield className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" />
              <span className="hidden sm:inline">Security</span>
            </button>
            <button type="button" onClick={onToggleDark} aria-label="Toggle theme" className={HEADER_BUTTON}>
              {darkMode ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={onLogout}
              aria-label="Sign out"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-medium hover:opacity-90 whitespace-nowrap shrink-0"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </header>
        <main className="flex-1 p-4 sm:p-8 max-w-[1440px] w-full mx-auto">{renderView()}</main>
      </div>
    </div>
  );
}

interface NavigationProps {
  items: NavItem[];
  activeView: ActiveView;
  onSelect: (view: ActiveView) => void;
}

function Navigation({ items, activeView, onSelect }: NavigationProps) {
  return (
    <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
      {items.map(({ id, label, icon: Icon }) => (
        <button
          key={id}
          type="button"
          aria-current={activeView === id ? 'page' : undefined}
          onClick={() => onSelect(id)}
          className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
            activeView === id
              ? 'bg-teal-50 dark:bg-teal-950/50 text-teal-800 dark:text-teal-300'
              : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100'
          }`}
        >
          <Icon className="h-4 w-4 shrink-0" />
          <span className="truncate">{label}</span>
        </button>
      ))}
    </nav>
  );
}
