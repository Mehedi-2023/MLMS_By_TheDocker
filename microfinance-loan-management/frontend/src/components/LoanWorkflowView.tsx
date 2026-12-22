import React, { useEffect, useState } from 'react';
import { Banknote, Calculator, Check, Plus, X } from 'lucide-react';
import { apiRequest } from '../services/apiClient';
import type {
  FlatLoanQuote,
  LoanApplication,
  LoanProduct,
  LoanRecord,
  MemberRecord,
  UserProfile,
} from '../types';

interface LoanWorkflowViewProps {
  user: UserProfile;
  onPortfolioChanged: () => void;
}

export const LoanWorkflowView: React.FC<LoanWorkflowViewProps> = ({
  user,
  onPortfolioChanged,
}) => {
  const [products, setProducts] = useState<LoanProduct[]>([]);
  const [members, setMembers] = useState<MemberRecord[]>([]);
  const [applications, setApplications] = useState<LoanApplication[]>([]);
  const [loans, setLoans] = useState<LoanRecord[]>([]);

  // Quote & Application form
  const [selectedMemberId, setSelectedMemberId] = useState<number>(0);
  const [selectedProductId, setSelectedProductId] = useState<number>(0);
  const [requestedAmount, setRequestedAmount] = useState('50000');
  const [purpose, setPurpose] = useState('');
  const [riskGrade, setRiskGrade] = useState('LOW');
  const [quote, setQuote] = useState<FlatLoanQuote | null>(null);

  // Schedule drawer
  const [scheduleLoan, setScheduleLoan] = useState<LoanRecord | null>(null);
  const [scheduleRows, setScheduleRows] = useState<Array<any>>([]);

  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const canOriginate = ['Administrator', 'Loan Officer'].includes(user.role);
  const canApprove = ['Administrator', 'Approving Officer'].includes(user.role);
  const canDisburse = ['Administrator', 'Cashier / Collection Staff'].includes(user.role);

  const loadAll = async () => {
    const [pRes, mRes, aRes, lRes] = await Promise.all([
      apiRequest<{ products: LoanProduct[] }>('/loan-products'),
      apiRequest<{ members: MemberRecord[] }>('/members'),
      apiRequest<{ applications: LoanApplication[] }>('/loan-applications'),
      apiRequest<{ loans: LoanRecord[] }>('/loans'),
    ]);
    setProducts(pRes.products);
    setMembers(mRes.members);
    setApplications(aRes.applications);
    setLoans(lRes.loans);
    if (mRes.members.length > 0 && selectedMemberId === 0) {
      setSelectedMemberId(mRes.members[0].id);
    }
    if (pRes.products.length > 0 && selectedProductId === 0) {
      setSelectedProductId(pRes.products[0].id);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  useEffect(() => {
    const prod = products.find((p) => p.id === selectedProductId);
    const amt = Number(requestedAmount);
    if (!prod || !(amt > 0)) return;
    apiRequest<{ quote: FlatLoanQuote }>('/loans/quote', {
      method: 'POST',
      body: JSON.stringify({
        principalAmount: amt,
        interestRatePct: prod.interest_rate_pct,
        termWeeks: prod.term_weeks,
        processingFeePct: prod.processing_fee_pct,
      }),
    })
      .then((res) => setQuote(res.quote))
      .catch(() => {});
  }, [selectedProductId, requestedAmount, products]);

  const handleSubmitApp = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      const res = await apiRequest<{ applicationNumber: string }>('/loan-applications', {
        method: 'POST',
        body: JSON.stringify({
          memberId: selectedMemberId,
          productId: selectedProductId,
          requestedAmount: Number(requestedAmount),
          purpose,
          riskGrade,
        }),
      });
      setFeedback({
        type: 'ok',
        text: `Application ${res.applicationNumber} submitted for credit committee approval.`,
      });
      setPurpose('');
      await loadAll();
      onPortfolioChanged();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to submit application.',
      });
    }
  };

  const handleApprove = async (appId: number) => {
    setFeedback(null);
    try {
      const res = await apiRequest<{ loanNumber: string }>(
        `/loan-applications/${appId}/approve`,
        {
          method: 'POST',
          body: JSON.stringify({ reviewNotes: `Approved by ${user.fullName} (${user.role})` }),
        }
      );
      setFeedback({
        type: 'ok',
        text: `Application approved and staged as ${res.loanNumber} for cashier disbursement.`,
      });
      await loadAll();
      onPortfolioChanged();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Approval failed.',
      });
    }
  };

  const handleReject = async (appId: number) => {
    setFeedback(null);
    try {
      await apiRequest(`/loan-applications/${appId}/reject`, {
        method: 'POST',
        body: JSON.stringify({ reviewNotes: `Declined by ${user.fullName}` }),
      });
      setFeedback({ type: 'ok', text: 'Application declined.' });
      await loadAll();
      onPortfolioChanged();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Reject failed.' });
    }
  };

  const handleDisburse = async (loanId: number) => {
    setFeedback(null);
    try {
      const res = await apiRequest<{ loanNumber: string }>(`/loans/${loanId}/disburse`, {
        method: 'POST',
      });
      setFeedback({
        type: 'ok',
        text: `Loan ${res.loanNumber} disbursed. Weekly schedule generated and ledger updated.`,
      });
      await loadAll();
      onPortfolioChanged();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Disbursement failed.',
      });
    }
  };

  const handleViewSchedule = async (loan: LoanRecord) => {
    const res = await apiRequest<{ schedule: Array<any> }>(`/loans/${loan.id}/schedule`);
    setScheduleLoan(loan);
    setScheduleRows(res.schedule);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-100">
          Loan Origination, Approvals &amp; Disbursements
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
          Segregated workflow: Loan Officer submits · Approving Officer underwrites · Cashier
          disburses
        </p>
      </div>

      {feedback && (
        <div
          className={`rounded-lg border px-4 py-3 text-xs ${
            feedback.type === 'ok'
              ? 'border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300'
              : 'border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-300'
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Flat-Rate Quote & Application Origination */}
        <div className="xl:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
          <div className="flex items-center gap-2">
            <Calculator className="h-4 w-4 text-teal-700 dark:text-teal-400" />
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Loan Calculator &amp; Application
            </h2>
          </div>

          <form onSubmit={handleSubmitApp} className="mt-4 space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Borrower Member
              </label>
              <select
                value={selectedMemberId}
                onChange={(e) => setSelectedMemberId(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              >
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.fullName} ({m.memberCode})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Loan Product
                </label>
                <select
                  value={selectedProductId}
                  onChange={(e) => setSelectedProductId(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.interest_rate_pct}% / {p.term_weeks}w)
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Principal Amount (USD)
                </label>
                <input
                  type="number"
                  required
                  min="1000"
                  value={requestedAmount}
                  onChange={(e) => setRequestedAmount(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-sm"
                />
              </div>
            </div>

            {quote && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs">
                <div>
                  <div className="text-slate-500">Interest ({quote.interestRatePct}%)</div>
                  <div className="font-mono font-semibold tabular-nums mt-0.5">
                    ${quote.interestAmount.toLocaleString()}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Total Payable</div>
                  <div className="font-mono font-semibold tabular-nums mt-0.5">
                    ${quote.totalPayable.toLocaleString()}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Weekly ({quote.termWeeks}w)</div>
                  <div className="font-mono font-semibold tabular-nums text-teal-700 dark:text-teal-400 mt-0.5">
                    ${quote.weeklyInstallment.toLocaleString()}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Orig. Fee</div>
                  <div className="font-mono font-semibold tabular-nums mt-0.5">
                    ${quote.processingFee.toLocaleString()}
                  </div>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Loan Purpose
                </label>
                <input
                  required
                  disabled={!canOriginate}
                  value={purpose}
                  onChange={(e) => setPurpose(e.target.value)}
                  placeholder="Inventory expansion / equipment"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Risk Grade
                </label>
                <select
                  value={riskGrade}
                  disabled={!canOriginate}
                  onChange={(e) => setRiskGrade(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                >
                  <option value="LOW">LOW</option>
                  <option value="MEDIUM">MEDIUM</option>
                  <option value="HIGH">HIGH</option>
                </select>
              </div>
            </div>

            <button
              type="submit"
              disabled={!canOriginate}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-sm font-medium disabled:opacity-50"
            >
              <Plus className="h-4 w-4" />
              {canOriginate
                ? 'Submit Loan Application'
                : `Origination restricted to Loan Officer / Admin`}
            </button>
          </form>
        </div>

        {/* Credit Committee Review Queue */}
        <div className="xl:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Credit Committee Review Queue
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 px-4 font-medium">Application</th>
                  <th className="py-2.5 px-4 font-medium">Product &amp; Purpose</th>
                  <th className="py-2.5 px-4 font-medium text-right">Amount</th>
                  <th className="py-2.5 px-4 font-medium">Status</th>
                  <th className="py-2.5 px-4 font-medium text-right">Decision</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {applications.map((a) => (
                  <tr key={a.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900 dark:text-slate-100">
                        {a.member_name}
                      </div>
                      <div className="text-xs font-mono text-slate-500">
                        {a.application_number} · Risk: {a.risk_grade}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs">
                      <div className="text-slate-900 dark:text-slate-100">{a.product_name}</div>
                      <div className="text-slate-500 truncate max-w-[200px]">{a.purpose}</div>
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-medium">
                      ${a.requested_amount.toLocaleString()}
                    </td>
                    <td className="py-3 px-4 text-xs">
                      <span
                        className={
                          a.status === 'APPROVED'
                            ? 'text-emerald-700 dark:text-emerald-400 font-medium'
                            : a.status === 'REJECTED'
                              ? 'text-red-600 font-medium'
                              : 'text-amber-600 font-medium'
                        }
                      >
                        {a.status.replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      {a.status === 'PENDING_REVIEW' && canApprove ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleApprove(a.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-teal-700 hover:bg-teal-800 text-white text-xs font-medium whitespace-nowrap"
                          >
                            <Check className="h-3 w-3" />
                            Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => handleReject(a.id)}
                            className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 hover:text-red-600 whitespace-nowrap"
                          >
                            Decline
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">
                          {a.reviewed_by_name || 'Awaiting Approval'}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Loan Portfolio & Cashier Disbursement Queue */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Loan Portfolio &amp; Disbursement Ledger
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4 font-medium">Loan / Member</th>
                <th className="py-3 px-4 font-medium">Product / Branch</th>
                <th className="py-3 px-4 font-medium text-right">Principal</th>
                <th className="py-3 px-4 font-medium text-right">Total Payable</th>
                <th className="py-3 px-4 font-medium text-right">Outstanding</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loans.map((l) => (
                <tr key={l.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                  <td className="py-3 px-4">
                    <div className="font-medium text-slate-900 dark:text-slate-100">
                      {l.member_name}
                    </div>
                    <div className="text-xs font-mono text-slate-500">
                      {l.loan_number} · ${l.weekly_installment.toLocaleString()}/wk
                    </div>
                  </td>
                  <td className="py-3 px-4 text-xs">
                    <div className="text-slate-900 dark:text-slate-100">{l.product_name}</div>
                    <div className="text-slate-500">{l.branch_name}</div>
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums">
                    ${l.principal_amount.toLocaleString()}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums">
                    ${l.total_payable.toLocaleString()}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums font-medium">
                    ${l.outstanding_balance.toLocaleString()}
                  </td>
                  <td className="py-3 px-4 text-xs">
                    <span
                      className={
                        l.status === 'OVERDUE'
                          ? 'text-red-600 font-medium'
                          : l.status === 'READY_FOR_DISBURSEMENT'
                            ? 'text-amber-600 font-medium'
                            : l.status === 'CLOSED'
                              ? 'text-slate-500 font-medium'
                              : 'text-emerald-700 dark:text-emerald-400 font-medium'
                      }
                    >
                      {l.status.replace(/_/g, ' ')}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right">
                    {l.status === 'READY_FOR_DISBURSEMENT' ? (
                      canDisburse ? (
                        <button
                          type="button"
                          onClick={() => handleDisburse(l.id)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-teal-700 hover:bg-teal-800 text-white text-xs font-medium whitespace-nowrap"
                        >
                          <Banknote className="h-3.5 w-3.5" />
                          Disburse Funds
                        </button>
                      ) : (
                        <span className="text-xs text-slate-400">Cashier Required</span>
                      )
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleViewSchedule(l)}
                        className="px-3 py-1 rounded border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                      >
                        Schedule
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Repayment Schedule Modal */}
      {scheduleLoan && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-2xl max-h-[85vh] overflow-y-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Repayment Schedule · {scheduleLoan.loan_number}
                </h3>
                <p className="text-xs text-slate-500">
                  {scheduleLoan.member_name} · {scheduleLoan.term_weeks} weekly installments
                </p>
              </div>
              <button
                type="button"
                onClick={() => setScheduleLoan(null)}
                className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <table className="w-full text-left border-collapse text-xs mt-4">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                  <th className="py-2 px-2">#</th>
                  <th className="py-2 px-2">Due Date</th>
                  <th className="py-2 px-2 text-right">Principal</th>
                  <th className="py-2 px-2 text-right">Interest</th>
                  <th className="py-2 px-2 text-right">Total Due</th>
                  <th className="py-2 px-2 text-right">Paid</th>
                  <th className="py-2 px-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {scheduleRows.map((s) => (
                  <tr key={s.id}>
                    <td className="py-2 px-2 font-mono">{s.installment_no}</td>
                    <td className="py-2 px-2 font-mono">{s.due_date}</td>
                    <td className="py-2 px-2 text-right font-mono tabular-nums">
                      ${s.principal_due.toLocaleString()}
                    </td>
                    <td className="py-2 px-2 text-right font-mono tabular-nums">
                      ${s.interest_due.toLocaleString()}
                    </td>
                    <td className="py-2 px-2 text-right font-mono tabular-nums font-medium">
                      ${s.total_due.toLocaleString()}
                    </td>
                    <td className="py-2 px-2 text-right font-mono tabular-nums">
                      ${s.paid_amount.toLocaleString()}
                    </td>
                    <td className="py-2 px-2">
                      <span
                        className={
                          s.status === 'PAID'
                            ? 'text-emerald-600 font-medium'
                            : s.status === 'OVERDUE'
                              ? 'text-red-600 font-medium'
                              : 'text-slate-500'
                        }
                      >
                        {s.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
