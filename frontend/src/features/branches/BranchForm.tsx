import { useState, type FormEvent } from 'react';
import { Button, Field, TextInput } from '@/components/form';
import { Modal } from '@/components/Modal';
import { Notice } from '@/components/Notice';
import { errorMessage } from '@/lib/apiClient';
import { branchesApi, type BranchRecord } from './api';

interface BranchFormProps {
  /** Null creates a new branch. */
  branch: BranchRecord | null;
  onClose: () => void;
  onSaved: (branch: BranchRecord) => void;
}

export function BranchForm({ branch, onClose, onSaved }: BranchFormProps) {
  const [values, setValues] = useState({
    code: branch?.code ?? '',
    name: branch?.name ?? '',
    region: branch?.region ?? '',
    address: branch?.address ?? '',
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
      const input = { ...values, code: values.code.trim().toUpperCase() };
      onSaved(branch ? await branchesApi.update(branch.id, input) : await branchesApi.create(input));
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  };

  return (
    <Modal title={branch ? 'Edit Branch' : 'Add Branch'} width="md" onClose={onClose}>
      <form onSubmit={submit} className="mt-4 space-y-3.5">
        {error && <Notice type="err">{error}</Notice>}
        <Field label="Branch Name">
          <TextInput required maxLength={120} placeholder="Dhaka Main Branch" {...bind('name')} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          {/* Ledger entries refer to the code, so it stays fixed once the branch exists. */}
          <Field label="Branch Code">
            <TextInput
              required
              maxLength={24}
              placeholder="BR-DHK-01"
              disabled={branch !== null}
              className="font-mono uppercase"
              {...bind('code')}
            />
          </Field>
          <Field label="Region">
            <TextInput required maxLength={80} placeholder="Dhaka" {...bind('region')} />
          </Field>
        </div>
        <Field label="Address">
          <TextInput required {...bind('address')} />
        </Field>
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={busy}>
            {busy ? 'Saving...' : 'Save Branch'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
