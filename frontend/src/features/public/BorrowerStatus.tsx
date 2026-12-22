import { KycBadge } from '@/features/members/KycBadge';
import { formatCode, formatMoney } from '@/lib/format';
import type { BorrowerOverview } from './api';

const STATUS_STYLES: Record<string, string> = {
  APPROVED: 'text-emerald-600',
  ACTIVE: 'text-emerald-600',
  REJECTED: 'text-red-600',
  OVERDUE: 'text-red-600',
  CLOSED: 'text-slate-500',
};

export function BorrowerStatus({ overview }: { overview: BorrowerOverview }) {
  if (!overview.member) return null;
  const rows = [
    ...overview.loans.map((loan) => ({
      key: loan.loan_number,
      title: `${loan.loan_number} · ${loan.product_name}`,
      detail: loan.next_due_date
        ? `Next installment ${formatMoney(loan.weekly_installment)} due ${loan.next_due_date}`
        : 'No installment due',
      amount: loan.outstanding_balance,
      status: loan.status as string,
    })),
    ...overview.applications.map((application) => ({
      key: application.application_number,
      title: `${application.application_number} · ${application.product_name}`,
      detail: `${application.purpose} · ${application.branch_name}`,
      amount: application.requested_amount,
      status: application.status as string,
    })),
  ];

  return (
    <div className="mt-8 pt-6 border-t border-slate-200 dark:border-slate-800">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Your Loans &amp; Applications</h3>
        <span className="text-xs">
          <span className="font-mono text-slate-500">{overview.member.member_code}</span> ·{' '}
          <KycBadge status={overview.member.kyc_status} />
        </span>
      </div>
      <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg text-xs">
        {rows.map((row) => (
          <div key={row.key} className="px-4 py-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="font-mono font-medium text-slate-900 dark:text-slate-100">{row.title}</div>
              <div className="text-slate-500">{row.detail}</div>
            </div>
            <div className="text-right">
              <div className="font-mono font-semibold tabular-nums">{formatMoney(row.amount)}</div>
              <div className={`font-medium ${STATUS_STYLES[row.status] ?? 'text-amber-600'}`}>
                {formatCode(row.status)}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
