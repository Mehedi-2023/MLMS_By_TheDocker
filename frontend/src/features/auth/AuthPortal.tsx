import type { Branch } from '@/types';
import type { SignedIn } from './api';
import { AuthLayout } from './AuthLayout';
import { LoginForm } from './LoginForm';
import { RegisterForm } from './RegisterForm';

export type AuthMode = 'login' | 'register';

interface AuthPortalProps {
  branches: Branch[];
  mode: AuthMode;
  onModeChange: (mode: AuthMode) => void;
  notice: string | null;
  onCancel: () => void;
  onSignedIn: (session: SignedIn) => void;
}

const TABS: Array<{ mode: AuthMode; label: string }> = [
  { mode: 'login', label: 'Sign In' },
  { mode: 'register', label: 'Register' },
];

/** Customers only. Staff sign in on AdminLoginPage. */
export function AuthPortal({ branches, mode, onModeChange, notice, onCancel, onSignedIn }: AuthPortalProps) {
  return (
    <AuthLayout
      area="Meridian Microfinance"
      headline="Apply for a loan and follow it from application to final installment."
      points={[
        'See your exact weekly installment before you apply.',
        'Your identity details are stored encrypted.',
      ]}
      title={mode === 'register' ? 'Create Customer Account' : 'Customer Sign In'}
      subtitle={
        mode === 'register'
          ? 'Register to apply for a loan and follow its progress.'
          : 'Sign in with your registered email and password.'
      }
      notice={notice}
      onCancel={onCancel}
      actions={
        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
          {TABS.map((tab) => (
            <button
              key={tab.mode}
              type="button"
              aria-pressed={mode === tab.mode}
              onClick={() => onModeChange(tab.mode)}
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
      }
    >
      {mode === 'login' ? (
        <LoginForm accountType="customer" onSignedIn={onSignedIn} />
      ) : (
        <RegisterForm branches={branches} onSignedIn={onSignedIn} />
      )}
    </AuthLayout>
  );
}
