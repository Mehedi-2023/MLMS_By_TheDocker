import { useState } from 'react';
import { Calculator, LayoutDashboard, LogOut, Moon, Shield, Sun, User } from 'lucide-react';
import type { AuthMode } from '@/features/auth/AuthPortal';
import { isStaff } from '@/lib/access';
import type { UserProfile } from '@/types';

export interface PortalHeaderProps {
  user: UserProfile | null;
  darkMode: boolean;
  onToggleDark: () => void;
  onOpenAuth: (mode: AuthMode) => void;
  onOpenWorkspace: () => void;
  onOpenSecurity: () => void;
  onLogout: () => void;
}

export function PortalHeader({
  user,
  darkMode,
  onToggleDark,
  onOpenAuth,
  onOpenWorkspace,
  onOpenSecurity,
  onLogout,
}: PortalHeaderProps) {
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const staff = user !== null && isStaff(user);

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm">
      <div className="max-w-[1320px] mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-8">
        {/* Left side: Logo */}
        <a
          href="#home"
          className="inline-flex items-center gap-2.5 font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0"
        >
          <span className="h-7 w-7 rounded-md bg-teal-700 text-white flex items-center justify-center text-sm font-bold">
            M
          </span>
          <span>Meridian</span>
        </a>

        {/* Right side: Nav Links (Home, Blog, About, Services, Rates) + Auth/Profile */}
        <div className="flex items-center gap-6 sm:gap-8">
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300">
            <a
              href="#home"
              className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Home
            </a>
            <a
              href="#blog"
              className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Blog
            </a>
            <a
              href="#about"
              className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              About
            </a>
            <a
              href="#services"
              className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Services
            </a>
            <a
              href="#rates"
              className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Loan Rates
            </a>
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onToggleDark}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
              aria-label="Toggle theme"
            >
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            {!user ? (
              <>
                <button
                  type="button"
                  onClick={() => onOpenAuth('register')}
                  className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
                >
                  Registration
                </button>
                <button
                  type="button"
                  onClick={() => onOpenAuth('login')}
                  className="px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0"
                >
                  Sign In
                </button>
              </>
            ) : (
              <div className="relative flex items-center gap-2">
                {staff && (
                  <button
                    type="button"
                    onClick={onOpenWorkspace}
                    className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-medium whitespace-nowrap shrink-0"
                  >
                    <LayoutDashboard className="h-3.5 w-3.5" />
                    Workspace
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setProfileMenuOpen((v) => !v)}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-900 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                >
                  <User className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" />
                  <span>Profile</span>
                </button>

                {profileMenuOpen && (
                  <div className="absolute right-0 top-12 w-64 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-lg p-3 z-50 text-xs space-y-2">
                    <div className="pb-2 border-b border-slate-100 dark:border-slate-800">
                      <div className="font-semibold text-slate-900 dark:text-slate-100">
                        {user.full_name}
                      </div>
                      <div className="text-slate-500 truncate">{user.email}</div>
                      <div className="text-teal-700 dark:text-teal-400 font-medium mt-0.5">
                        {user.role}
                      </div>
                    </div>

                    {staff && (
                      <button
                        type="button"
                        onClick={() => {
                          setProfileMenuOpen(false);
                          onOpenWorkspace();
                        }}
                        className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-left font-medium"
                      >
                        <LayoutDashboard className="h-3.5 w-3.5" />
                        Open Operations Dashboard
                      </button>
                    )}

                    <a
                      href="#apply"
                      onClick={() => setProfileMenuOpen(false)}
                      className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-left font-medium"
                    >
                      <Calculator className="h-3.5 w-3.5" />
                      Apply for Loan / My Status
                    </a>

                    <button
                      type="button"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        onOpenSecurity();
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-left font-medium"
                    >
                      <Shield className="h-3.5 w-3.5" />
                      2FA Security &amp; Sessions
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        onLogout();
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/30 text-red-600 dark:text-red-400 text-left font-medium"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      Sign Out
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
