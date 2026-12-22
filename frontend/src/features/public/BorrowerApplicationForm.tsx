import { useState, type FormEvent } from 'react';
import { ArrowRight } from 'lucide-react';
import { Button, Field, Select, TextInput } from '@/components/form';
import { Notice, type Feedback } from '@/components/Notice';
import { errorMessage } from '@/lib/apiClient';
import { formatPercent } from '@/lib/format';
import type { Catalog, LoanProduct, UserProfile } from '@/types';
import { portalApi, type BorrowerMember } from './api';

interface BorrowerApplicationFormProps {
  user: UserProfile;
  catalog: Catalog;
  member: BorrowerMember | null;
  product: LoanProduct | undefined;
  amount: string;
  onProductChange: (id: number) => void;
  onAmountChange: (amount: string) => void;
  onSubmitted: () => void;
}

export function BorrowerApplicationForm({
  user,
  catalog,
  member,
  product,
  amount,
  onProductChange,
  onAmountChange,
  onSubmitted,
}: BorrowerApplicationFormProps) {
  const [purpose, setPurpose] = useState('');
  const [identity, setIdentity] = useState({
    national_id: '',
    phone: '',
    address: '',
    occupation: '',
    monthly_income: '',
    branch: user.branch ?? catalog.branches[0]?.id ?? 0,
  });
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);

  const bind = (name: keyof typeof identity) => ({
    value: identity[name],
    onChange: (event: { target: { value: string } }) => setIdentity({ ...identity, [name]: event.target.value }),
  });

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!product) return;
    setBusy(true);
    setFeedback(null);
    try {
      const application = await portalApi.apply({
        product: product.id,
        requested_amount: amount,
        purpose,
        ...(member ? {} : identity),
      });
      setFeedback({
        type: 'ok',
        text: `Application ${application.application_number} was submitted. ${
          member?.kyc_status === 'VERIFIED'
            ? 'Our credit committee will review it shortly.'
            : 'Our staff will verify your identity before it can be approved.'
        }`,
      });
      setPurpose('');
      onSubmitted();
    } catch (err) {
      setFeedback({ type: 'err', text: errorMessage(err) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4 text-sm">
      <div className="pb-3 border-b border-slate-100 dark:border-slate-800">
        <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">Submit Loan Application</div>
        <div className="text-xs text-slate-500">
          Applicant: {user.full_name} ({user.email})
        </div>
      </div>

      {feedback && <Notice type={feedback.type}>{feedback.text}</Notice>}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Field label="Loan Product">
          <Select required value={product?.id ?? ''} onChange={(e) => onProductChange(Number(e.target.value))}>
            {catalog.products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({formatPercent(p.interest_rate_pct)} / {p.term_weeks}w)
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Requested Principal ($)">
          <TextInput
            type="number"
            required
            step="0.01"
            min={product?.min_amount}
            max={product?.max_amount}
            value={amount}
            onChange={(e) => onAmountChange(e.target.value)}
            className="font-mono"
          />
        </Field>
      </div>

      {!member && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-slate-100 dark:border-slate-800">
          <Field label="National ID (Encrypted)">
            <TextInput required placeholder="NID-4091827" className="font-mono" {...bind('national_id')} />
          </Field>
          <Field label="Phone Number (Encrypted)">
            <TextInput required placeholder="+1-555-0192" className="font-mono" {...bind('phone')} />
          </Field>
          <Field label="Business / Home Address (Encrypted)">
            <TextInput required placeholder="28 Commerce Row" {...bind('address')} />
          </Field>
          <Field label="Servicing Branch">
            <Select
              required
              value={identity.branch}
              onChange={(e) => setIdentity({ ...identity, branch: Number(e.target.value) })}
            >
              {catalog.branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Occupation">
            <TextInput required placeholder="Retail Trade" {...bind('occupation')} />
          </Field>
          <Field label="Monthly Income ($)">
            <TextInput type="number" min="0" step="0.01" required className="font-mono" {...bind('monthly_income')} />
          </Field>
        </div>
      )}

      <Field label="Purpose of Loan">
        <TextInput
          required
          value={purpose}
          onChange={(e) => setPurpose(e.target.value)}
          placeholder="e.g. Purchase commercial sewing equipment & fabric stock"
        />
      </Field>
      <Button type="submit" disabled={busy || !product} size="lg">
        {busy ? 'Submitting Application...' : 'Submit Loan Application'}
        <ArrowRight className="h-3.5 w-3.5" />
      </Button>
    </form>
  );
}
