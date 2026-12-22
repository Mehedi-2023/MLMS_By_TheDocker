import { useState } from 'react';
import { Banknote } from 'lucide-react';
import { Button, Select, TextInput } from '@/components/form';
import { Notice, type Feedback } from '@/components/Notice';
import { DataTable, Panel } from '@/components/table';
import { can } from '@/lib/access';
import { errorMessage } from '@/lib/apiClient';
import { formatCode, formatMoney } from '@/lib/format';
import { useDebounced } from '@/lib/useDebounced';
import { usePagedList } from '@/lib/usePagedList';
import type { LoanRecord, LoanStatus, UserProfile } from '@/types';
import { loansApi } from './api';
import { ScheduleModal } from './ScheduleModal';

const STATUS_STYLES: Record<LoanStatus, string> = {
  OVERDUE: 'text-red-600',
  READY_FOR_DISBURSEMENT: 'text-amber-600',
  CLOSED: 'text-slate-500',
  ACTIVE: 'text-emerald-700 dark:text-emerald-400',
};

interface LoanPortfolioProps {
  user: UserProfile;
  revision: number;
  onDisbursed: () => void;
}

export function LoanPortfolio({ user, revision, onDisbursed }: LoanPortfolioProps) {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const loans = usePagedList<LoanRecord>('/loans/', { search: useDebounced(search), status }, 25, revision);
  const [scheduleLoan, setScheduleLoan] = useState<LoanRecord | null>(null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);

  const disburse = async (loan: LoanRecord) => {
    setBusy(true);
    setFeedback(null);
    try {
      const result = await loansApi.disburse(loan.id);
      setFeedback({
        type: 'ok',
        text: `${result.loan_number} disbursed. The first installment is due ${result.next_due_date}.`,
      });
      onDisbursed();
    } catch (err) {
      setFeedback({ type: 'err', text: errorMessage(err) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Panel
      title="Loan Portfolio & Disbursement Ledger"
      actions={
        <div className="flex flex-wrap gap-3">
          <TextInput
            type="search"
            aria-label="Search loans"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search borrower or loan..."
            className="!w-56"
          />
          <Select aria-label="Loan status" value={status} onChange={(e) => setStatus(e.target.value)} className="!w-48">
            <option value="">All statuses</option>
            <option value="READY_FOR_DISBURSEMENT">Ready for disbursement</option>
            <option value="ACTIVE">Active</option>
            <option value="OVERDUE">Overdue</option>
            <option value="CLOSED">Closed</option>
          </Select>
        </div>
      }
    >
      {feedback && (
        <div className="p-4">
          <Notice type={feedback.type}>{feedback.text}</Notice>
        </div>
      )}
      <DataTable
        list={loans}
        empty="No loans found."
        columns={[
          { label: 'Loan / Member' },
          { label: 'Product / Branch' },
          { label: 'Principal', align: 'right' },
          { label: 'Total Payable', align: 'right' },
          { label: 'Outstanding', align: 'right' },
          { label: 'Status' },
          { label: 'Action', align: 'right' },
        ]}
        row={(l) => (
          <tr key={l.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
            <td className="py-3 px-4">
              <div className="font-medium text-slate-900 dark:text-slate-100">{l.member_name}</div>
              <div className="text-xs font-mono text-slate-500">
                {l.loan_number} · {formatMoney(l.weekly_installment)}/wk
              </div>
            </td>
            <td className="py-3 px-4 text-xs">
              <div className="text-slate-900 dark:text-slate-100">{l.product_name}</div>
              <div className="text-slate-500">{l.branch_name}</div>
            </td>
            <td className="py-3 px-4 text-right font-mono tabular-nums">{formatMoney(l.principal_amount)}</td>
            <td className="py-3 px-4 text-right font-mono tabular-nums">{formatMoney(l.total_payable)}</td>
            <td className="py-3 px-4 text-right font-mono tabular-nums font-medium">
              {formatMoney(l.outstanding_balance)}
            </td>
            <td className={`py-3 px-4 text-xs font-medium ${STATUS_STYLES[l.status]}`}>{formatCode(l.status)}</td>
            <td className="py-3 px-4 text-right">
              {l.status !== 'READY_FOR_DISBURSEMENT' ? (
                <Button variant="secondary" onClick={() => setScheduleLoan(l)} size="sm">
                  Schedule
                </Button>
              ) : can(user, 'loans.disburse') ? (
                <Button disabled={busy} onClick={() => disburse(l)} size="sm">
                  <Banknote className="h-3.5 w-3.5" />
                  Disburse Funds
                </Button>
              ) : (
                <span className="text-xs text-slate-400">Cashier Required</span>
              )}
            </td>
          </tr>
        )}
      />
      {scheduleLoan && <ScheduleModal loan={scheduleLoan} onClose={() => setScheduleLoan(null)} />}
    </Panel>
  );
}
