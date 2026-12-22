import { useState } from 'react';
import { Button, TextInput } from '@/components/form';
import { DataTable, Panel } from '@/components/table';
import { formatCode, formatDateTime, formatMoney } from '@/lib/format';
import { useDebounced } from '@/lib/useDebounced';
import { usePagedList } from '@/lib/usePagedList';
import type { LoanRecord, RepaymentRecord, UserProfile } from '@/types';
import { LoanDueStatus, PaymentForm } from './PaymentForm';

interface FieldCollectionViewProps {
  user: UserProfile;
  onPortfolioChanged: () => void;
}

export function FieldCollectionView({ user, onPortfolioChanged }: FieldCollectionViewProps) {
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<LoanRecord | null>(null);
  const loans = usePagedList<LoanRecord>(
    '/loans/',
    { status__in: 'ACTIVE,OVERDUE', ordering: '-days_past_due,-id', search: useDebounced(search) },
    10
  );
  const repayments = usePagedList<RepaymentRecord>('/repayments/', {}, 20);

  const handlePosted = (receipt: RepaymentRecord) => {
    // The receipt carries the new balance, so the form is right before the lists reload.
    setSelected((loan) =>
      loan?.id === receipt.loan && receipt.loan_status !== 'CLOSED'
        ? { ...loan, outstanding_balance: receipt.outstanding_balance, status: receipt.loan_status }
        : null
    );
    loans.reload();
    repayments.reload();
    onPortfolioChanged();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-100">
          Field Collection &amp; Consumer Payment Entry
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
          Record installments and issue repayment receipts. The most overdue loans are listed first.
        </p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-5">
          <PaymentForm user={user} loan={selected} onPosted={handlePosted} />
        </div>
        <div className="xl:col-span-7">
          <Panel
            title="Field Collection Sheet"
            actions={
              <TextInput
                type="search"
                aria-label="Search loans"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search borrower or loan ID..."
                className="!w-64"
              />
            }
          >
            <DataTable
              list={loans}
              empty="No active or overdue loans."
              columns={[
                { label: 'Loan / Borrower' },
                { label: 'Status' },
                { label: 'Weekly', align: 'right' },
                { label: 'Outstanding', align: 'right' },
                { label: 'Action', align: 'right' },
              ]}
              row={(l) => (
                <tr
                  key={l.id}
                  className={`hover:bg-slate-50 dark:hover:bg-slate-800/50 ${
                    l.id === selected?.id ? 'bg-teal-50/40 dark:bg-teal-950/20' : ''
                  }`}
                >
                  <td className="py-3 px-4">
                    <div className="font-medium text-slate-900 dark:text-slate-100">{l.member_name}</div>
                    <div className="text-xs font-mono text-slate-500 dark:text-slate-400">
                      {l.loan_number} · {l.phone_masked}
                    </div>
                  </td>
                  <td className="py-3 px-4 text-xs">
                    <LoanDueStatus loan={l} />
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums">{formatMoney(l.weekly_installment)}</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums font-medium">
                    {formatMoney(l.outstanding_balance)}
                  </td>
                  <td className="py-3 px-4 text-right">
                    <Button variant="secondary" onClick={() => setSelected(l)} size="sm">
                      Collect
                    </Button>
                  </td>
                </tr>
              )}
            />
          </Panel>
        </div>
      </div>

      <Panel title="Repayment Receipts">
        <DataTable
          list={repayments}
          empty="No repayments recorded yet."
          columns={[
            { label: 'Receipt' },
            { label: 'Borrower / Loan' },
            { label: 'Channel & Officer' },
            { label: 'Principal', align: 'right' },
            { label: 'Interest', align: 'right' },
            { label: 'Total Paid', align: 'right' },
          ]}
          row={(r) => (
            <tr key={r.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
              <td className="py-2.5 px-4 font-mono text-xs text-slate-700 dark:text-slate-300">{r.receipt_number}</td>
              <td className="py-2.5 px-4">
                <div className="font-medium text-slate-900 dark:text-slate-100">{r.member_name}</div>
                <div className="text-xs font-mono text-slate-500">
                  {r.loan_number} · {formatDateTime(r.collected_at)}
                </div>
              </td>
              <td className="py-2.5 px-4 text-xs text-slate-600 dark:text-slate-300">
                {formatCode(r.payment_channel)} · {r.collector_name || 'Staff'}
              </td>
              <td className="py-2.5 px-4 text-right font-mono tabular-nums text-xs">
                {formatMoney(r.principal_component)}
              </td>
              <td className="py-2.5 px-4 text-right font-mono tabular-nums text-xs">
                {formatMoney(r.interest_component)}
              </td>
              <td className="py-2.5 px-4 text-right font-mono tabular-nums font-medium text-emerald-700 dark:text-emerald-400">
                {formatMoney(r.amount)}
              </td>
            </tr>
          )}
        />
      </Panel>
    </div>
  );
}
