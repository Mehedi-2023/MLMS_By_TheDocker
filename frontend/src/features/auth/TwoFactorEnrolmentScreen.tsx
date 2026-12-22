import { ShieldAlert } from 'lucide-react';
import { Button } from '@/components/form';
import type { UserProfile } from '@/types';
import { TwoFactorSetup } from './TwoFactorSetup';

interface TwoFactorEnrolmentScreenProps {
  user: UserProfile;
  onComplete: () => void;
  onLogout: () => void;
}

/** Shown instead of the workspace: the API refuses staff requests until 2FA is active. */
export function TwoFactorEnrolmentScreen({ user, onComplete, onLogout }: TwoFactorEnrolmentScreenProps) {
  return (
    <main className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 p-6">
      <section className="w-full max-w-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 space-y-6">
        <div>
          <ShieldAlert className="h-5 w-5 text-amber-600" />
          <h1 className="mt-2 text-2xl font-semibold text-slate-900 dark:text-slate-100">
            Set Up Two-Factor Authentication
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {user.email} needs an authenticator app, such as Google Authenticator, 1Password or Authy, before opening the
            workspace.
          </p>
        </div>
        <TwoFactorSetup onComplete={onComplete} />
        <Button variant="secondary" onClick={onLogout}>
          Sign Out
        </Button>
      </section>
    </main>
  );
}
