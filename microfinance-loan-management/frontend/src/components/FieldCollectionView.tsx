import React, { useEffect, useState } from 'react';
import { CheckCircle2, Search } from 'lucide-react';
import { apiRequest } from '../services/apiClient';
import type { LoanRecord, RepaymentRecord, UserProfile } from '../types';

interface FieldCollectionViewProps {
  user: UserProfile;
  onPortfolioChanged: () => void;
}

export const FieldCollectionView: React.FC<FieldCollectionViewProps> = ({
  user,
  onPortfolioChanged,
}) => {
  const [loans, setLoans] = useState<LoanRecord[]>([]);
  const [repayments, setRepayments] = useState<RepaymentRecord[]>([]);
  const [selectedLoanId, setSelectedLoanId] = useState<number>(0);
  const [amount, setAmount] = useState('');
  const [channel, setChannel] = useState('FIELD_CASH');
  const [notes, setNotes] = useState('');
  const [search, setSearch] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const canPostRepayment = ['Administrator', 'Field Officer', 'Cashier / Collection Staff'].includes(
    user.role
  );

  const loadData = async () => {
    const [loanRes, repRes] = await Promise.all([
      apiRequest<{ loans: LoanRecord[] }>('/loans'),
      apiRequest<{ repayments: RepaymentRecord[] }>('/repayments'),
    ]);
    const collectible = loanRes.loans.filter((l) => ['ACTIVE', 'OVERDUE'].includes(l.status));
    setLoans(collectible);
    setRepayments(repRes.repayments);
    if (collectible.length > 0 && selectedLoanId === 0) {
      setSelectedLoanId(collectible[0].id);
      setAmount(String(collectible[0].weekly_installment));
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSelectLoan = (loan: LoanRecord) => {
    setSelectedLoanId(loan.id);
    setAmount(String(Math.min(loan.weekly_installment, loan.outstanding_balance)));
    setFeedback(null);
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedLoanId) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await apiRequest<{
        receiptNumber: string;
        loanNumber: string;
        nextOutstanding: number;
      }>('/repayments', {
        method: 'POST',
        body: JSON.stringify({
          loanId: selectedLoanId,
          amount: Number(amount),
          paymentChannel: channel,
          notes,
        }),
      });
      setFeedback({
        type: 'ok',
        text: `Receipt ${res.receiptNumber} posted for ${res.loanNumber}. Remaining balance: $${res.nextOutstanding.toLocaleString()}.`,
      });
      setNotes('');
      await loadData();
      onPortfolioChanged();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to post consumer payment.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const filteredLoans = loans
    .filter(
      (l) =>
        l.member_name.toLowerCase().includes(search.toLowerCase()) ||
        l.loan_number.toLowerCase().includes(search.toLowerCase()) ||
        l.member_code.toLowerCase().includes(search.toLowerCase())
    )
    .sort((a, b) => b.days_past_due - a.days_past_due);

  const selectedLoan = loans.find((l) => l.id === selectedLoanId);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-100">
          Field Collection &amp; Consumer Payment Entry
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
          Record field installments, clear overdue accounts, and issue atomic repayment receipts
        </p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Consumer Payment Entry Form */}
        <div className="xl:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Consumer Payment Entry
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Collector: {user.fullName} ({user.role})
          </p>

          {!canPostRepayment && (
            <div className="mt-4 rounded-lg border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/30 p-3 text-xs text-amber-800 dark:text-amber-300">
              Read-only view for {user.role}. Only Field Officers, Cashiers, or Administrators can
              submit repayment entries.
            </div>
          )}

          {feedback && (
            <div
              className={`mt-4 rounded-lg border px-3.5 py-2.5 text-xs ${
                feedback.type === 'ok'
                  ? 'border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300'
                  : 'border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-300'
              }`}
            >
              {feedback.text}
            </div>
          )}

          <form onSubmit={handleRecordPayment} className="mt-5 space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Active / Overdue Loan Account
              </label>
              <select
                value={selectedLoanId}
                onChange={(e) => {
                  const found = loans.find((l) => l.id === Number(e.target.value));
                  if (found) handleSelectLoan(found);
                }}
                disabled={!canPostRepayment}
                className="w-full px-3 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              >
                {loans.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.loan_number} — {l.member_name} (Bal: ${l.outstanding_balance.toLocaleString()})
                  </option>
                ))}
              </select>
            </div>

            {selectedLoan && (
              <div className="grid grid-cols-3 gap-2 p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs">
                <div>
                  <div className="text-slate-500">Weekly Due</div>
                  <div className="font-mono font-medium tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                    ${selectedLoan.weekly_installment.toLocaleString()}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Outstanding</div>
                  <div className="font-mono font-medium tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                    ${selectedLoan.outstanding_balance.toLocaleString()}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Status</div>
                  <div
                    className={`font-medium mt-0.5 ${
                      selectedLoan.status === 'OVERDUE' ? 'text-red-600' : 'text-emerald-600'
                    }`}
                  >
                    {selectedLoan.status === 'OVERDUE'
                      ? `Overdue (${selectedLoan.days_past_due}d)`
                      : 'Active'}
                  </div>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Collected Amount (USD)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="1"
                  required
                  disabled={!canPostRepayment}
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Collection Channel
                </label>
                <select
                  value={channel}
                  disabled={!canPostRepayment}
                  onChange={(e) => setChannel(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                >
                  <option value="FIELD_CASH">Field Cash Collection</option>
                  <option value="MOBILE_MONEY">Mobile Money Transfer</option>
                  <option value="BANK_TRANSFER">Branch Bank Deposit</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Field Receipt Note
              </label>
              <input
                type="text"
                disabled={!canPostRepayment}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Market stall visit, verified member signature"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={!canPostRepayment || submitting || loans.length === 0}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-sm font-medium disabled:opacity-50 whitespace-nowrap"
            >
              <CheckCircle2 className="h-4 w-4" />
              {submitting ? 'Posting Payment...' : 'Post Repayment Receipt'}
            </button>
          </form>
        </div>

        {/* Priority Collection Queue */}
        <div className="xl:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Field Collection Sheet
            </h2>
            <div className="relative w-64">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search borrower or loan ID..."
                className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 px-4 font-medium">Loan / Borrower</th>
                  <th className="py-2.5 px-4 font-medium">Status</th>
                  <th className="py-2.5 px-4 font-medium text-right">Weekly</th>
                  <th className="py-2.5 px-4 font-medium text-right">Outstanding</th>
                  <th className="py-2.5 px-4 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredLoans.map((l) => (
                  <tr
                    key={l.id}
                    className={`hover:bg-slate-50 dark:hover:bg-slate-800/50 ${
                      l.id === selectedLoanId ? 'bg-teal-50/40 dark:bg-teal-950/20' : ''
                    }`}
                  >
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900 dark:text-slate-100">
                        {l.member_name}
                      </div>
                      <div className="text-xs font-mono text-slate-500 dark:text-slate-400">
                        {l.loan_number} · {l.phone_masked}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs">
                      <span
                        className={
                          l.status === 'OVERDUE'
                            ? 'text-red-600 dark:text-red-400 font-medium'
                            : 'text-emerald-700 dark:text-emerald-400 font-medium'
                        }
                      >
                        {l.status === 'OVERDUE' ? `Overdue ${l.days_past_due}d` : 'Active'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      ${l.weekly_installment.toLocaleString()}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-medium">
                      ${l.outstanding_balance.toLocaleString()}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => handleSelectLoan(l)}
                        className="px-3 py-1 rounded border border-slate-200 dark:border-slate-700 text-xs font-medium text-teal-700 dark:text-teal-400 hover:bg-teal-50 dark:hover:bg-teal-950/40 whitespace-nowrap"
                      >
                        Collect
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Recent Repayment Receipts Table */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Verified Repayment Receipts Ledger
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                <th className="py-2.5 px-4 font-medium">Receipt</th>
                <th className="py-2.5 px-4 font-medium">Borrower / Loan</th>
                <th className="py-2.5 px-4 font-medium">Channel &amp; Officer</th>
                <th className="py-2.5 px-4 font-medium text-right">Principal</th>
                <th className="py-2.5 px-4 font-medium text-right">Interest</th>
                <th className="py-2.5 px-4 font-medium text-right">Total Paid</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {repayments.slice(0, 20).map((r) => (
                <tr key={r.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                  <td className="py-2.5 px-4 font-mono text-xs text-slate-700 dark:text-slate-300">
                    {r.receipt_number}
                  </td>
                  <td className="py-2.5 px-4">
                    <div className="font-medium text-slate-900 dark:text-slate-100">
                      {r.member_name}
                    </div>
                    <div className="text-xs font-mono text-slate-500">
                      {r.loan_number} · {new Date(r.collected_at).toLocaleString()}
                    </div>
                  </td>
                  <td className="py-2.5 px-4 text-xs text-slate-600 dark:text-slate-300">
                    {r.payment_channel.replace(/_/g, ' ')} · {r.collector_name || 'Staff'}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums text-xs">
                    ${r.principal_component.toLocaleString()}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums text-xs">
                    ${r.interest_component.toLocaleString()}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums font-medium text-emerald-700 dark:text-emerald-400">
                    ${r.amount.toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
