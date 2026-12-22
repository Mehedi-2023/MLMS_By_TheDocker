import { useState, type FormEvent } from 'react';
import { KeyRound, ShieldAlert, ShieldCheck } from 'lucide-react';
import { Button, Field, TextInput } from '@/components/form';
import { Modal } from '@/components/Modal';
import { Notice, type Feedback } from '@/components/Notice';
import { errorMessage } from '@/lib/apiClient';
import type { UserProfile } from '@/types';
import { authApi } from './api';
import { SessionList } from './SessionList';
import { TwoFactorSetup } from './TwoFactorSetup';

interface SecurityModalProps {
  user: UserProfile;
  onClose: () => void;
  onUserUpdated: () => Promise<void>;
}

export function SecurityModal({ user, onClose, onUserUpdated }: SecurityModalProps) {
  const [settingUp, setSettingUp] = useState(false);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);

  const close = () => {
    // 2FA may already be active if the dialog is closed on the recovery-code step.
    if (settingUp) void onUserUpdated();
    onClose();
  };

  const finishSetup = async () => {
    await onUserUpdated();
    setSettingUp(false);
    setFeedback({ type: 'ok', text: 'Two-factor authentication is now active on your account.' });
  };

  const disable = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    try {
      await authApi.disableTwoFactor(password);
      setPassword('');
      await onUserUpdated();
      setFeedback({ type: 'ok', text: 'Two-factor authentication has been disabled.' });
    } catch (err) {
      setFeedback({ type: 'err', text: errorMessage(err) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      title="Account Security"
      subtitle={`${user.full_name} · ${user.role} · ${user.email}`}
      width="2xl"
      onClose={close}
    >
      <div className="mt-5 space-y-5">
        {feedback && <Notice type={feedback.type}>{feedback.text}</Notice>}

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            {user.two_factor_enabled ? (
              <ShieldCheck className="h-5 w-5 text-emerald-600" />
            ) : (
              <ShieldAlert className="h-5 w-5 text-amber-600" />
            )}
            <div>
              <div className="text-sm font-medium text-slate-900 dark:text-slate-100">Authenticator App</div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {user.two_factor_enabled
                  ? `Active: a code is needed at every sign-in.${user.two_factor_required ? ' Required for your account.' : ''}`
                  : 'Not set up. Use Google Authenticator, 1Password or Authy.'}
              </div>
            </div>
          </div>
          {!user.two_factor_enabled && !settingUp && (
            <Button onClick={() => setSettingUp(true)}>
              <KeyRound className="h-3.5 w-3.5" />
              Enable 2FA
            </Button>
          )}
        </div>

        {settingUp && <TwoFactorSetup onComplete={() => void finishSetup()} />}

        {user.two_factor_enabled && !user.two_factor_required && !settingUp && (
          <form onSubmit={disable} className="flex flex-wrap items-end gap-3">
            <div className="flex-1 min-w-[200px]">
              <Field label="Confirm password to disable 2FA">
                <TextInput type="password" required value={password} onChange={(e) => setPassword(e.target.value)} />
              </Field>
            </div>
            <Button type="submit" variant="danger" disabled={busy}>
              Disable 2FA
            </Button>
          </form>
        )}

        <div className="pt-5 border-t border-slate-200 dark:border-slate-800">
          <SessionList />
        </div>
      </div>
    </Modal>
  );
}
