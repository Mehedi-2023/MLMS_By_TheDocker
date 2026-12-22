import { useState, type FormEvent } from 'react';
import { ArrowRight } from 'lucide-react';
import { Button, Field, TextInput } from '@/components/form';
import { Notice } from '@/components/Notice';
import { errorMessage } from '@/lib/apiClient';
import { authApi, type AccountType, type SignedIn } from './api';

interface LoginFormProps {
  /** The API refuses the other kind of account on this form. */
  accountType: AccountType;
  onSignedIn: (session: SignedIn) => void;
}

export function LoginForm({ accountType, onSignedIn }: LoginFormProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      onSignedIn(await authApi.login(email, password, accountType));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="mt-6 space-y-4">
      {error && <Notice type="err">{error}</Notice>}
      <Field label="Email">
        <TextInput type="email" required autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} />
      </Field>
      <Field label="Password">
        <TextInput
          type="password"
          required
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </Field>
      <Button type="submit" disabled={busy} size="lg" className="w-full">
        {busy ? 'Signing in...' : 'Sign In'}
        <ArrowRight className="h-4 w-4" />
      </Button>
    </form>
  );
}
