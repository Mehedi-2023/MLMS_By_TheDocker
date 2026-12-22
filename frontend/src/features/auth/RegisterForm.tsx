import { useState, type FormEvent } from 'react';
import { UserPlus } from 'lucide-react';
import { Button, Field, Select, TextInput } from '@/components/form';
import { Notice } from '@/components/Notice';
import { errorMessage } from '@/lib/apiClient';
import type { Branch } from '@/types';
import { authApi, type SignedIn } from './api';

/** Borrowers only. An Administrator creates staff accounts. */
export function RegisterForm({ branches, onSignedIn }: { branches: Branch[]; onSignedIn: (session: SignedIn) => void }) {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [branch, setBranch] = useState<number | null>(branches[0]?.id ?? null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      onSignedIn(await authApi.registerBorrower({ email, full_name: fullName, password, branch }));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="mt-6 space-y-4">
      {error && <Notice type="err">{error}</Notice>}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Field label="Full Name">
          <TextInput required autoComplete="name" value={fullName} onChange={(e) => setFullName(e.target.value)} />
        </Field>
        <Field label="Email">
          <TextInput type="email" required autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <Field label="Password (at least 10 characters)">
          <TextInput
            type="password"
            required
            minLength={10}
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </Field>
        <Field label="Nearest Branch">
          <Select value={branch ?? ''} onChange={(e) => setBranch(Number(e.target.value))}>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <Button type="submit" disabled={busy} size="lg" className="w-full">
        <UserPlus className="h-4 w-4" />
        {busy ? 'Creating account...' : 'Create Borrower Account'}
      </Button>
      <p className="text-xs text-slate-500">Staff member? Ask your Administrator to create your account.</p>
    </form>
  );
}
