import { useState, type FormEvent } from 'react';
import { Button, Field, Select, TextInput } from '@/components/form';
import { Modal } from '@/components/Modal';
import { Notice } from '@/components/Notice';
import { errorMessage } from '@/lib/apiClient';
import type { Branch, MemberRecord, UserProfile } from '@/types';
import { membersApi } from './api';

interface MemberFormProps {
  user: UserProfile;
  branches: Branch[];
  onClose: () => void;
  onCreated: (member: MemberRecord) => void;
}

export function MemberForm({ user, branches, onClose, onCreated }: MemberFormProps) {
  // Staff can only onboard into their own branch; the API refuses anything else.
  const choices = user.role === 'Administrator' ? branches : branches.filter((b) => b.id === user.branch);
  const [values, setValues] = useState({
    full_name: '',
    email: '',
    national_id: '',
    phone: '',
    address: '',
    bank_account: '',
    occupation: '',
    monthly_income: '',
    branch: user.branch ?? choices[0]?.id ?? 0,
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const bind = (name: keyof typeof values) => ({
    value: values[name],
    onChange: (event: { target: { value: string } }) => setValues({ ...values, [name]: event.target.value }),
  });

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      onCreated(await membersApi.create(values));
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  };

  return (
    <Modal title="Onboard Microfinance Member" onClose={onClose}>
      <form onSubmit={submit} className="mt-4 space-y-4">
        {error && <Notice type="err">{error}</Notice>}
        {choices.length === 0 && (
          <Notice type="warn">A member must belong to a branch, and none is available to you yet.</Notice>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <Field label="Full Name">
            <TextInput required {...bind('full_name')} />
          </Field>
          <Field label="Email">
            <TextInput type="email" required {...bind('email')} />
          </Field>
          <Field label="National ID (Encrypted)">
            <TextInput required placeholder="NID-9901234" className="font-mono" {...bind('national_id')} />
          </Field>
          <Field label="Phone (Encrypted)">
            <TextInput required placeholder="+1-555-0199" className="font-mono" {...bind('phone')} />
          </Field>
          <Field label="Address (Encrypted)">
            <TextInput required {...bind('address')} />
          </Field>
          <Field label="Bank Account (Encrypted, optional)">
            <TextInput placeholder="ACCT-1029-4411" className="font-mono" {...bind('bank_account')} />
          </Field>
          <Field label="Occupation / Trade">
            <TextInput required placeholder="Retail Grocery" {...bind('occupation')} />
          </Field>
          <Field label="Monthly Income">
            <TextInput type="number" min="0" step="0.01" required className="font-mono" {...bind('monthly_income')} />
          </Field>
          <Field label="Branch">
            <Select
              value={values.branch}
              onChange={(e) => setValues({ ...values, branch: Number(e.target.value) })}
              disabled={choices.length < 2}
            >
              {choices.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <div className="flex justify-end gap-3">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={busy || choices.length === 0}>
            {busy ? 'Saving...' : 'Save Member Record'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
