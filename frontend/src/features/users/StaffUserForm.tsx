import { useState, type FormEvent } from 'react';
import { Button, Field, Select, TextInput } from '@/components/form';
import { Modal } from '@/components/Modal';
import { Notice } from '@/components/Notice';
import { errorMessage } from '@/lib/apiClient';
import { STAFF_ROLES, type Branch, type StaffRole, type UserProfile } from '@/types';
import { usersApi } from './api';

interface StaffUserFormProps {
  branches: Branch[];
  onClose: () => void;
  onCreated: (user: UserProfile) => void;
}

export function StaffUserForm({ branches, onClose, onCreated }: StaffUserFormProps) {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<StaffRole>('Loan Officer');
  const [branch, setBranch] = useState<number | null>(branches[0]?.id ?? null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Without a branch, everyone except an Administrator would see no records at all.
  const needsBranch = role !== 'Administrator' && branch === null;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      onCreated(await usersApi.create({ full_name: fullName, email, password, role, branch }));
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  };

  return (
    <Modal title="Create Staff Account" width="md" onClose={onClose}>
      <form onSubmit={submit} className="mt-4 space-y-3.5">
        {error && <Notice type="err">{error}</Notice>}
        {needsBranch && <Notice type="warn">No branches exist yet. Add one under Branches before creating {role} accounts.</Notice>}
        <Field label="Full Name">
          <TextInput required value={fullName} onChange={(e) => setFullName(e.target.value)} />
        </Field>
        <Field label="Work Email">
          <TextInput type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <Field label="Initial Password (at least 10 characters)">
          <TextInput
            type="password"
            required
            minLength={10}
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Role">
            <Select value={role} onChange={(e) => setRole(e.target.value as StaffRole)}>
              {STAFF_ROLES.map((r) => (
                <option key={r}>{r}</option>
              ))}
            </Select>
          </Field>
          <Field label="Branch">
            <Select value={branch ?? ''} onChange={(e) => setBranch(Number(e.target.value))}>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={busy || needsBranch}>
            Create User
          </Button>
        </div>
      </form>
    </Modal>
  );
}
