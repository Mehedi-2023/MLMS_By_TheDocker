import { useEffect, useState, type FormEvent } from 'react';
import { Calculator, Plus } from 'lucide-react';
import { Button, Field, Select, TextInput } from '@/components/form';
import { Notice, type Feedback } from '@/components/Notice';
import { can } from '@/lib/access';
import { errorMessage } from '@/lib/apiClient';
import { formatMoney, formatPercent } from '@/lib/format';
import { useDebounced } from '@/lib/useDebounced';
import { usePagedList } from '@/lib/usePagedList';
import type { LoanProduct, MemberRecord, UserProfile } from '@/types';
import { loansApi } from './api';
import { useLoanQuote } from './useLoanQuote';

export function ApplicationForm({ user, onSubmitted }: { user: UserProfile; onSubmitted: () => void }) {
  const allowed = can(user, 'applications.create');
  const [memberSearch, setMemberSearch] = useState('');
  const members = usePagedList<MemberRecord>('/members/', { search: useDebounced(memberSearch) }, 50);
  const products = usePagedList<LoanProduct>('/loan-products/', { is_active: true }, 200);

  const [memberId, setMemberId] = useState(0);
  const [productId, setProductId] = useState(0);
  const [amount, setAmount] = useState('50000');
  const [purpose, setPurpose] = useState('');
  const [riskGrade, setRiskGrade] = useState('LOW');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);

  const product = products.items.find((p) => p.id === productId);
  const quote = useLoanQuote(product, amount);

  // Keep the selection on a listed option, so the form never submits a member that is not shown.
  useEffect(() => {
    if (!members.items.some((m) => m.id === memberId)) setMemberId(members.items[0]?.id ?? 0);
  }, [members.items, memberId]);
  useEffect(() => {
    if (!productId && products.items[0]) setProductId(products.items[0].id);
  }, [products.items, productId]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      const application = await loansApi.submitApplication({
        member: memberId,
        product: productId,
        requested_amount: amount,
        purpose,
        risk_grade: riskGrade,
      });
      setFeedback({
        type: 'ok',
        text: `Application ${application.application_number} for ${application.member_name} was submitted for approval.`,
      });
      setPurpose('');
      onSubmitted();
    } catch (err) {
      setFeedback({ type: 'err', text: errorMessage(err) });
    } finally {
      setBusy(false);
    }
  };

  const figures = quote && [
    [`Interest (${formatPercent(quote.interest_rate_pct)})`, quote.interest_amount],
    ['Total Payable', quote.total_payable],
    [`Weekly (${quote.term_weeks}w)`, quote.weekly_installment],
    ['Orig. Fee', quote.processing_fee],
  ];

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
      <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900 dark:text-slate-100">
        <Calculator className="h-4 w-4 text-teal-700 dark:text-teal-400" />
        Loan Calculator &amp; Application
      </h2>
      <form onSubmit={submit} className="mt-4 space-y-4">
        {feedback && <Notice type={feedback.type}>{feedback.text}</Notice>}
        {(members.error || products.error) && <Notice type="err">{members.error || products.error}</Notice>}
        {allowed && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <Field label="Find Member">
              <TextInput
                type="search"
                value={memberSearch}
                onChange={(e) => setMemberSearch(e.target.value)}
                placeholder="Name, code or email"
              />
            </Field>
            <Field label="Borrower Member">
              <Select required value={memberId || ''} onChange={(e) => setMemberId(Number(e.target.value))}>
                {members.items.length === 0 && <option value="">No members found</option>}
                {members.items.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.full_name} ({m.member_code})
                  </option>
                ))}
              </Select>
            </Field>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <Field label="Loan Product">
            <Select required value={productId || ''} onChange={(e) => setProductId(Number(e.target.value))}>
              {products.items.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({formatPercent(p.interest_rate_pct)} / {p.term_weeks}w)
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Principal Amount (USD)">
            <TextInput
              type="number"
              required
              step="0.01"
              min={product?.min_amount}
              max={product?.max_amount}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="font-mono"
            />
          </Field>
        </div>

        {figures && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs">
            {figures.map(([label, value]) => (
              <div key={label}>
                <div className="text-slate-500">{label}</div>
                <div className="font-mono font-semibold tabular-nums mt-0.5">{formatMoney(value)}</div>
              </div>
            ))}
          </div>
        )}

        {allowed ? (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div className="sm:col-span-2">
                <Field label="Loan Purpose">
                  <TextInput
                    required
                    value={purpose}
                    onChange={(e) => setPurpose(e.target.value)}
                    placeholder="Inventory expansion / equipment"
                  />
                </Field>
              </div>
              <Field label="Risk Grade">
                <Select value={riskGrade} onChange={(e) => setRiskGrade(e.target.value)}>
                  <option value="LOW">LOW</option>
                  <option value="MEDIUM">MEDIUM</option>
                  <option value="HIGH">HIGH</option>
                </Select>
              </Field>
            </div>
            <Button type="submit" disabled={busy || !memberId || !productId} size="lg" className="w-full">
              <Plus className="h-4 w-4" />
              {busy ? 'Submitting...' : 'Submit Loan Application'}
            </Button>
          </>
        ) : (
          <p className="text-xs text-slate-500">Only a Loan Officer or Administrator can submit applications.</p>
        )}
      </form>
    </div>
  );
}
