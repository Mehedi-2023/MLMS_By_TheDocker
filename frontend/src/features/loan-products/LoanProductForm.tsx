import { useState, type FormEvent } from 'react';
import { Button, Field, TextInput } from '@/components/form';
import { Modal } from '@/components/Modal';
import { Notice } from '@/components/Notice';
import { errorMessage } from '@/lib/apiClient';
import type { LoanProduct } from '@/types';
import { loanProductsApi, type LoanProductInput } from './api';

interface LoanProductFormProps {
  /** Null creates a new product. */
  product: LoanProduct | null;
  onClose: () => void;
  onSaved: (product: LoanProduct) => void;
}

export function LoanProductForm({ product, onClose, onSaved }: LoanProductFormProps) {
  const [values, setValues] = useState<LoanProductInput>({
    code: product?.code ?? '',
    name: product?.name ?? '',
    interest_rate_pct: product?.interest_rate_pct ?? '',
    term_weeks: String(product?.term_weeks ?? ''),
    min_amount: product?.min_amount ?? '',
    max_amount: product?.max_amount ?? '',
    processing_fee_pct: product?.processing_fee_pct ?? '1.50',
    grace_days: String(product?.grace_days ?? 3),
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const bind = (name: keyof LoanProductInput) => ({
    required: true,
    value: values[name],
    onChange: (event: { target: { value: string } }) => setValues({ ...values, [name]: event.target.value }),
  });
  const bindNumber = (name: keyof LoanProductInput, min: string, step: string) => ({
    ...bind(name),
    type: 'number',
    min,
    step,
    className: 'font-mono',
  });

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const input = { ...values, code: values.code.trim().toUpperCase() };
      onSaved(product ? await loanProductsApi.update(product.id, input) : await loanProductsApi.create(input));
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  };

  return (
    <Modal title={product ? 'Edit Loan Product' : 'Add Loan Product'} onClose={onClose}>
      <form onSubmit={submit} className="mt-4 space-y-3.5">
        {error && <Notice type="err">{error}</Notice>}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <Field label="Product Name">
            <TextInput maxLength={120} placeholder="Small Business Loan" {...bind('name')} />
          </Field>
          <Field label="Product Code">
            <TextInput
              maxLength={32}
              placeholder="LP-SMALL-50"
              disabled={product !== null}
              {...bind('code')}
              className="font-mono uppercase"
            />
          </Field>
          <Field label="Flat Interest Rate (%)">
            <TextInput {...bindNumber('interest_rate_pct', '0', '0.01')} />
          </Field>
          <Field label="Term (weeks)">
            <TextInput max="520" {...bindNumber('term_weeks', '1', '1')} />
          </Field>
          <Field label="Minimum Amount">
            <TextInput {...bindNumber('min_amount', '1', '0.01')} />
          </Field>
          <Field label="Maximum Amount">
            <TextInput {...bindNumber('max_amount', '1', '0.01')} />
          </Field>
          <Field label="Processing Fee (%)">
            <TextInput max="100" {...bindNumber('processing_fee_pct', '0', '0.01')} />
          </Field>
          <Field label="Grace Period (days)">
            <TextInput {...bindNumber('grace_days', '0', '1')} />
          </Field>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={busy}>
            {busy ? 'Saving...' : 'Save Product'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
