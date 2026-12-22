import { useEffect, useState } from 'react';
import { FileDown } from 'lucide-react';
import { Button } from '@/components/form';
import { Notice } from '@/components/Notice';
import { DataTable, Panel } from '@/components/table';
import { api, errorMessage } from '@/lib/apiClient';
import { formatCode, formatMoney } from '@/lib/format';
import { usePagedList } from '@/lib/usePagedList';
import type { Decimal } from '@/types';
import { balanceSheetLines, incomeStatementLines, type FinancialStatements, type StatementLine } from './statements';

interface LedgerEntry {
  id: number;
  entry_code: string;
  branch_name: string;
  account_type: string;
  direction: string;
  amount: Decimal;
  reference_id: string;
  description: string;
}

export function FinancialStatementsView() {
  const [statements, setStatements] = useState<FinancialStatements | null>(null);
  const [error, setError] = useState<string | null>(null);
  const ledger = usePagedList<LedgerEntry>('/accounting/ledger/');

  useEffect(() => {
    api
      .get<FinancialStatements>('/accounting/statements/')
      .then(setStatements)
      .catch((err) => setError(errorMessage(err)));
  }, []);

  const downloadPdf = async () => {
    if (!statements) return;
    try {
      // Loaded on demand: the PDF library is large and rarely needed.
      const { exportStatementsPdf } = await import('./exportStatementsPdf');
      exportStatementsPdf(statements);
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-100">
            Financial Statements &amp; General Ledger
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Calculated live from the double-entry ledger</p>
        </div>
        <Button onClick={downloadPdf} disabled={!statements}>
          <FileDown className="h-3.5 w-3.5" />
          Download Statements PDF
        </Button>
      </div>

      {error && <Notice type="err">{error}</Notice>}
      {statements && !statements.is_balanced && (
        <Notice type="err">The ledger does not balance. Ask an Administrator to investigate before using these figures.</Notice>
      )}

      {statements && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
          <StatementCard title="Income Statement" lines={incomeStatementLines(statements)} />
          <StatementCard title="Balance Sheet" lines={balanceSheetLines(statements)} />
        </div>
      )}
      {!statements && !error && <p className="text-sm text-slate-500">Loading financial statements...</p>}

      <Panel title="Double-Entry General Ledger">
        <DataTable
          list={ledger}
          empty="No ledger entries yet."
          columns={[
            { label: 'Entry' },
            { label: 'Account & Reference' },
            { label: 'Description' },
            { label: 'Direction' },
            { label: 'Amount', align: 'right' },
          ]}
          row={(entry) => (
            <tr key={entry.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
              <td className="py-2.5 px-4 font-mono text-xs">{entry.entry_code}</td>
              <td className="py-2.5 px-4 text-xs">
                <div className="font-medium text-slate-900 dark:text-slate-100">{formatCode(entry.account_type)}</div>
                <div className="font-mono text-slate-500">
                  {entry.reference_id} · {entry.branch_name}
                </div>
              </td>
              <td className="py-2.5 px-4 text-xs text-slate-600 dark:text-slate-300">{entry.description}</td>
              <td className="py-2.5 px-4 text-xs font-mono">{entry.direction}</td>
              <td className="py-2.5 px-4 text-right font-mono tabular-nums font-medium">{formatMoney(entry.amount)}</td>
            </tr>
          )}
        />
      </Panel>
    </div>
  );
}

function StatementCard({ title, lines }: { title: string; lines: StatementLine[] }) {
  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
      <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 pb-3 border-b border-slate-100 dark:border-slate-800">
        {title}
      </h2>
      <div className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
        {lines.map((line) => (
          <div
            key={line.label}
            className={`py-3 flex justify-between gap-4 ${
              line.total
                ? 'font-semibold text-slate-900 dark:text-slate-100'
                : line.deduction
                  ? 'text-amber-700 dark:text-amber-400'
                  : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <span>{line.label}</span>
            <span className="font-mono tabular-nums">
              {line.deduction ? `(${formatMoney(line.amount)})` : formatMoney(line.amount)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
