import { useEffect, useRef, useState, type FormEvent } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { Button, Field, Select, TextInput } from '@/components/form';
import { Notice, type Feedback } from '@/components/Notice';
import { can } from '@/lib/access';
import { errorMessage } from '@/lib/apiClient';
import { formatMoney } from '@/lib/format';
import type { LoanRecord, PaymentChannel, RepaymentRecord, UserProfile } from '@/types';
import { newIdempotencyKey, repaymentsApi } from './api';

interface PaymentFormProps {
  user: UserProfile;
  loan: LoanRecord | null;
  onPosted: (receipt: RepaymentRecord) => void;
}

function suggestedAmount(loan: LoanRecord): string {
  return Number(loan.weekly_installment) < Number(loan.outstanding_balance)
    ? loan.weekly_installment
    : loan.outstanding_balance;
}

export function PaymentForm({ user, loan, onPosted }: PaymentFormProps) {
  const [amount, setAmount] = useState('');
  const [channel, setChannel] = useState<PaymentChannel>('FIELD_CASH');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  // A failed attempt may still have reached the server, so an unchanged retry must reuse its key.
  const attempt = useRef<{ payload: string; key: string } | null>(null);

  useEffect(() => {
    if (loan) setAmount(suggestedAmount(loan));
  }, [loan?.id]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!loan) return;
    const input = { loan: loan.id, amount, payment_channel: channel, notes };
    const payload = JSON.stringify(input);
    if (attempt.current?.payload !== payload) attempt.current = { payload, key: newIdempotencyKey() };
    setBusy(true);
    setFeedback(null);
    try {
      const receipt = await repaymentsApi.create(input, attempt.current.key);
      attempt.current = null;
      setNotes('');
      setFeedback({
        type: 'ok',
        text: `Receipt ${receipt.receipt_number} posted for ${receipt.loan_number}. Remaining balance: ${formatMoney(receipt.outstanding_balance)}.`,
      });
      onPosted(receipt);
    } catch (err) {
      setFeedback({ type: 'err', text: errorMessage(err) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
      <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Consumer Payment Entry</h2>
      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
        Collector: {user.full_name} ({user.role})
      </p>
      <form onSubmit={submit} className="mt-5 space-y-4">
        {feedback && <Notice type={feedback.type}>{feedback.text}</Notice>}
        {loan ? (
          <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs space-y-2">
            <div className="font-medium text-slate-900 dark:text-slate-100">
              {loan.member_name} · <span className="font-mono">{loan.loan_number}</span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <div className="text-slate-500">Weekly Due</div>
                <div className="font-mono font-medium tabular-nums mt-0.5">{formatMoney(loan.weekly_installment)}</div>
              </div>
              <div>
                <div className="text-slate-500">Outstanding</div>
                <div className="font-mono font-medium tabular-nums mt-0.5">{formatMoney(loan.outstanding_balance)}</div>
              </div>
              <div>
                <div className="text-slate-500">Status</div>
                <LoanDueStatus loan={loan} />
              </div>
            </div>
          </div>
        ) : (
          <Notice type="warn">Choose a loan with “Collect” in the collection sheet.</Notice>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Collected Amount (USD)">
            <TextInput
              type="number"
              step="0.01"
              min="0.01"
              max={loan?.outstanding_balance}
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="font-mono"
            />
          </Field>
          <Field label="Collection Channel">
            <Select value={channel} onChange={(e) => setChannel(e.target.value as PaymentChannel)}>
              <option value="FIELD_CASH">Field Cash Collection</option>
              <option value="MOBILE_MONEY">Mobile Money Transfer</option>
              <option value="BANK_TRANSFER">Branch Bank Deposit</option>
            </Select>
          </Field>
        </div>
        <Field label="Field Receipt Note (optional)">
          <TextInput
            maxLength={500}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="e.g. Market stall visit, verified member signature"
          />
        </Field>
        <Button
          type="submit"
          disabled={busy || !loan || !can(user, 'repayments.create')}
          size="lg" className="w-full"
        >
          <CheckCircle2 className="h-4 w-4" />
          {busy ? 'Posting Payment...' : 'Post Repayment Receipt'}
        </Button>
      </form>
    </div>
  );
}

export function LoanDueStatus({ loan }: { loan: LoanRecord }) {
  return loan.status === 'OVERDUE' ? (
    <span className="font-medium text-red-600 dark:text-red-400">Overdue {loan.days_past_due}d</span>
  ) : (
    <span className="font-medium text-emerald-700 dark:text-emerald-400">Active</span>
  );
}
