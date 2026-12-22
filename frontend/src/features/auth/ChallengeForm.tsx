import { useState, type FormEvent } from 'react';
import { ArrowRight, KeyRound } from 'lucide-react';
import { Button, Field, TextInput } from '@/components/form';
import { Notice } from '@/components/Notice';
import { errorMessage } from '@/lib/apiClient';
import { authApi, type SignedIn } from './api';

interface ChallengeFormProps {
  challenge: { token: string; email: string };
  onSignedIn: (session: SignedIn) => void;
  onBack: () => void;
}

export function ChallengeForm({ challenge, onSignedIn, onBack }: ChallengeFormProps) {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      onSignedIn(await authApi.completeChallenge(challenge.token, code.replace(/\s/g, '')));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="flex items-center gap-3 text-teal-700 dark:text-teal-400">
        <KeyRound className="h-5 w-5" />
        <span className="text-sm font-medium">Two-Factor Verification</span>
      </div>
      <h2 className="mt-2 text-2xl font-semibold text-slate-900 dark:text-slate-100">Enter Authenticator Code</h2>
      <p className="mt-1 mb-4 text-sm text-slate-600 dark:text-slate-400">
        Enter the 6-digit code for <span className="font-medium">{challenge.email}</span>, or one of your recovery codes.
      </p>
      {error && <Notice type="err">{error}</Notice>}
      <form onSubmit={submit} className="mt-6 space-y-5">
        <Field label="Authenticator or Recovery Code">
          <TextInput
            required
            autoFocus
            autoComplete="one-time-code"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="123456"
            className="font-mono !text-base tracking-widest"
          />
        </Field>
        <div className="flex items-center justify-between gap-4">
          <Button variant="secondary" onClick={onBack}>
            Back to Sign In
          </Button>
          <Button type="submit" disabled={busy}>
            {busy ? 'Verifying...' : 'Verify & Sign In'}
            <ArrowRight className="h-4 w-4" />
          </Button>
        </div>
      </form>
    </>
  );
}
