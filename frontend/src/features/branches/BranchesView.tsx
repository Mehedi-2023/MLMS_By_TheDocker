import { useState } from 'react';
import { Plus } from 'lucide-react';
import { Button } from '@/components/form';
import { Notice } from '@/components/Notice';
import { DataTable, Panel } from '@/components/table';
import { formatMoney } from '@/lib/format';
import { usePagedList } from '@/lib/usePagedList';
import type { BranchRecord } from './api';
import { BranchCashForm } from './BranchCashForm';
import { BranchForm } from './BranchForm';

type Dialog = { name: 'form'; branch: BranchRecord | null } | { name: 'cash'; branch: BranchRecord };

/** `onChanged` refreshes the branch lists used by the other screens. */
export function BranchesView({ onChanged }: { onChanged: () => void }) {
  const branches = usePagedList<BranchRecord>('/organization/');
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const saved = (text: string) => {
    setDialog(null);
    setMessage(text);
    branches.reload();
    onChanged();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-100">Branches</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Staff, members and loans belong to a branch. Loans are paid out from the cash in its drawer.
          </p>
        </div>
        <Button onClick={() => setDialog({ name: 'form', branch: null })}>
          <Plus className="h-3.5 w-3.5" />
          Add Branch
        </Button>
      </div>

      {message && <Notice type="ok">{message}</Notice>}

      <Panel>
        <DataTable
          list={branches}
          empty="No branches yet. Use “Add Branch” to create the first one."
          columns={[
            { label: 'Branch' },
            { label: 'Region' },
            { label: 'Address' },
            { label: 'Cash in Drawer', align: 'right' },
            { label: 'Actions', align: 'right' },
          ]}
          row={(b) => (
            <tr key={b.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
              <td className="py-3 px-4">
                <div className="font-medium text-slate-900 dark:text-slate-100">{b.name}</div>
                <div className="text-xs font-mono text-slate-500">{b.code}</div>
              </td>
              <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300">{b.region}</td>
              <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300">{b.address}</td>
              <td className="py-3 px-4 text-right font-mono tabular-nums">{formatMoney(b.cash_drawer_balance)}</td>
              <td className="py-3 px-4">
                <div className="flex justify-end gap-2">
                  <Button variant="secondary" size="sm" onClick={() => setDialog({ name: 'cash', branch: b })}>
                    Cash
                  </Button>
                  <Button variant="secondary" size="sm" onClick={() => setDialog({ name: 'form', branch: b })}>
                    Edit
                  </Button>
                </div>
              </td>
            </tr>
          )}
        />
      </Panel>

      {dialog?.name === 'form' && (
        <BranchForm
          branch={dialog.branch}
          onClose={() => setDialog(null)}
          onSaved={(b) =>
            saved(
              dialog.branch
                ? `${b.name} was updated.`
                : `${b.name} was created. Use “Cash” to add its opening cash before paying out loans.`
            )
          }
        />
      )}
      {dialog?.name === 'cash' && (
        <BranchCashForm
          branch={dialog.branch}
          onClose={() => setDialog(null)}
          onSaved={(b) => saved(`${b.name} now has ${formatMoney(b.cash_drawer_balance)} in its drawer.`)}
        />
      )}
    </div>
  );
}
