import { useState } from 'react';
import { ArrowLeft, Lock, ShieldCheck } from 'lucide-react';
import vaultEditorialImage from '@/assets/images/vault-editorial.jpg';
import { Notice } from '@/components/Notice';
import type { Branch } from '@/types';
import type { SignedIn } from './api';
import { ChallengeForm } from './ChallengeForm';
import { LoginForm } from './LoginForm';
import { RegisterForm } from './RegisterForm';

export type AuthMode = 'login' | 'register';

interface AuthPortalProps {
  branches: Branch[];
  initialMode: AuthMode;
  notice?: string | null;
  onCancel: () => void;
  onSignedIn: (session: SignedIn) => void;
}

const TABS: Array<{ mode: AuthMode; label: string }> = [
  { mode: 'login', label: 'Sign In' },
  { mode: 'register', label: 'Register' },
];

export function AuthPortal({ branches, initialMode, notice, onCancel, onSignedIn }: AuthPortalProps) {
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [challenge, setChallenge] = useState<{ token: string; email: string } | null>(null);

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-slate-50 dark:bg-slate-950">
      <div className="relative lg:col-span-5 min-h-[280px] lg:min-h-screen overflow-hidden bg-slate-900">
        <img
          src={vaultEditorialImage}
          alt="Meridian Microfinance Cooperative Atrium"
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/55 to-slate-950/30" />
        <div className="relative z-10 flex h-full flex-col justify-between p-8 lg:p-12 text-white">
          <div>
            <button
              type="button"
              onClick={onCancel}
              className="mb-6 inline-flex items-center gap-2 text-xs font-medium text-slate-200 hover:text-white transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Meridian Website
            </button>
            <p className="text-xs font-medium tracking-wider text-teal-300">Meridian Microfinance Core</p>
            <h1 className="mt-3 text-3xl lg:text-4xl font-semibold tracking-tight leading-tight text-balance">
              Portfolio Stewardship, Field Collections, and Regulatory Auditability.
            </h1>
          </div>
          <div className="space-y-4 border-t border-white/15 pt-6 text-sm text-slate-200">
            <div className="flex items-start gap-3">
              <ShieldCheck className="h-4 w-4 text-teal-300 shrink-0 mt-0.5" />
              <p>Role-based access for every staff member, with two-factor authentication required at sign-in.</p>
            </div>
            <div className="flex items-start gap-3">
              <Lock className="h-4 w-4 text-teal-300 shrink-0 mt-0.5" />
              <p>Borrower identity details are encrypted, and every action is kept in a tamper-evident audit log.</p>
            </div>
          </div>
        </div>
      </div>

      <div className="lg:col-span-7 flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8">
          {challenge ? (
            <ChallengeForm challenge={challenge} onSignedIn={onSignedIn} onBack={() => setChallenge(null)} />
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-slate-200 dark:border-slate-800">
                <div>
                  <h2 className="text-2xl font-semibold text-slate-900 dark:text-slate-100">
                    {mode === 'register' ? 'Create Borrower Account' : 'Account Sign In'}
                  </h2>
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                    {mode === 'register'
                      ? 'Register to apply for a loan and follow its progress.'
                      : 'Sign in with your registered email and password.'}
                  </p>
                </div>
                <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
                  {TABS.map((tab) => (
                    <button
                      key={tab.mode}
                      type="button"
                      aria-pressed={mode === tab.mode}
                      onClick={() => setMode(tab.mode)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                        mode === tab.mode
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>
              {notice && (
                <div className="mt-5">
                  <Notice type="warn">{notice}</Notice>
                </div>
              )}
              {mode === 'login' ? (
                <LoginForm onSignedIn={onSignedIn} onChallenge={setChallenge} />
              ) : (
                <RegisterForm branches={branches} onSignedIn={onSignedIn} />
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
