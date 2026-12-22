import { useState, type FormEvent } from 'react';
import { Button, Field, Select, TextInput } from '@/components/form';
import { Modal } from '@/components/Modal';
import { Notice } from '@/components/Notice';
import { errorMessage } from '@/lib/apiClient';
import { formatMoney } from '@/lib/format';
import { branchesApi, type BranchRecord } from './api';

interface BranchCashFormProps {
  branch: BranchRecord;
  onClose: () => void;
  onSaved: (branch: BranchRecord) => void;
}

/** Capital paid into, or taken out of, the branch drawer. The API also writes the ledger entry. */
export function BranchCashForm({ branch, onClose, onSaved }: BranchCashFormProps) {
  const [direction, setDirection] = useState<'in' | 'out'>('in');
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      onSaved(await branchesApi.adjustCash(branch.id, direction === 'in' ? amount : `-${amount}`, reason));
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  };

  return (
    <Modal
      title="Branch Cash"
      subtitle={`${branch.name} · in the drawer now: ${formatMoney(branch.cash_drawer_balance)}`}
      width="md"
      onClose={onClose}
    >
      <form onSubmit={submit} className="mt-4 space-y-3.5">
        {error && <Notice type="err">{error}</Notice>}
        <div className="grid grid-cols-2 gap-3">
          <Field label="Type">
            <Select value={direction} onChange={(e) => setDirection(e.target.value as 'in' | 'out')}>
              <option value="in">Add cash</option>
              <option value="out">Take cash out</option>
            </Select>
          </Field>
          <Field label="Amount">
            <TextInput
              type="number"
              required
              min="0.01"
              step="0.01"
              className="font-mono"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </Field>
        </div>
        <Field label="Reason">
          <TextInput
            required
            maxLength={255}
            placeholder="Opening capital"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </Field>
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={busy}>
            {busy ? 'Saving...' : 'Record Cash'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
