import { useEffect, useState } from 'react';
import { Modal } from '@/components/Modal';
import { Notice } from '@/components/Notice';
import { errorMessage } from '@/lib/apiClient';
import { formatMoney } from '@/lib/format';
import type { LoanRecord, ScheduleRow } from '@/types';
import { loansApi } from './api';

const STATUS_STYLES = {
  PAID: 'text-emerald-600 font-medium',
  OVERDUE: 'text-red-600 font-medium',
  PENDING: 'text-slate-500',
};

export function ScheduleModal({ loan, onClose }: { loan: LoanRecord; onClose: () => void }) {
  const [rows, setRows] = useState<ScheduleRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loansApi
      .schedule(loan.id)
      .then(setRows)
      .catch((err) => setError(errorMessage(err)));
  }, [loan.id]);

  return (
    <Modal
      title={`Repayment Schedule · ${loan.loan_number}`}
      subtitle={`${loan.member_name} · ${loan.term_weeks} weekly installments`}
      width="2xl"
      onClose={onClose}
    >
      <div className="mt-4 overflow-x-auto">
        {error && <Notice type="err">{error}</Notice>}
        {!rows && !error && <p className="text-xs text-slate-500">Loading...</p>}
        {rows && (
          <table className="w-full text-left border-collapse text-xs">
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
              {rows.map((row) => (
                <tr key={row.id}>
                  <td className="py-2 px-2 font-mono">{row.installment_no}</td>
                  <td className="py-2 px-2 font-mono">{row.due_date}</td>
                  <td className="py-2 px-2 text-right font-mono tabular-nums">{formatMoney(row.principal_due)}</td>
                  <td className="py-2 px-2 text-right font-mono tabular-nums">{formatMoney(row.interest_due)}</td>
                  <td className="py-2 px-2 text-right font-mono tabular-nums font-medium">
                    {formatMoney(row.total_due)}
                  </td>
                  <td className="py-2 px-2 text-right font-mono tabular-nums">{formatMoney(row.paid_amount)}</td>
                  <td className={`py-2 px-2 ${STATUS_STYLES[row.status]}`}>{row.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </Modal>
  );
}
