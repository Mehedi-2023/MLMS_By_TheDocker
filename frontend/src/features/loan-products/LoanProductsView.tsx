import { useState } from 'react';
import { Plus } from 'lucide-react';
import { Button } from '@/components/form';
import { Notice, type Feedback } from '@/components/Notice';
import { DataTable, Panel } from '@/components/table';
import { errorMessage } from '@/lib/apiClient';
import { formatMoney, formatPercent } from '@/lib/format';
import { usePagedList } from '@/lib/usePagedList';
import type { LoanProduct } from '@/types';
import { loanProductsApi } from './api';
import { LoanProductForm } from './LoanProductForm';

/** `onChanged` refreshes the products shown on the public website. */
export function LoanProductsView({ onChanged }: { onChanged: () => void }) {
  const products = usePagedList<LoanProduct>('/loan-products/');
  const [editing, setEditing] = useState<{ product: LoanProduct | null } | null>(null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);

  const saved = (text: string) => {
    setEditing(null);
    setFeedback({ type: 'ok', text });
    products.reload();
    onChanged();
  };

  const toggle = async (product: LoanProduct) => {
    setBusy(true);
    try {
      const { name, is_active } = await loanProductsApi.update(product.id, { is_active: !product.is_active });
      saved(`${name} is now ${is_active ? 'open' : 'closed'} for new applications.`);
    } catch (err) {
      setFeedback({ type: 'err', text: errorMessage(err) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-100">Loan Products</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Active products appear on the public website. New rates and fees also apply to applications not yet approved.
          </p>
        </div>
        <Button onClick={() => setEditing({ product: null })}>
          <Plus className="h-3.5 w-3.5" />
          Add Loan Product
        </Button>
      </div>

      {feedback && <Notice type={feedback.type}>{feedback.text}</Notice>}

      <Panel>
        <DataTable
          list={products}
          empty="No loan products yet. Use “Add Loan Product” to create the first one."
          columns={[
            { label: 'Product' },
            { label: 'Interest' },
            { label: 'Term' },
            { label: 'Amount Range', align: 'right' },
            { label: 'Fee' },
            { label: 'Grace' },
            { label: 'Status' },
            { label: 'Actions', align: 'right' },
          ]}
          row={(p) => (
            <tr key={p.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
              <td className="py-3 px-4">
                <div className="font-medium text-slate-900 dark:text-slate-100">{p.name}</div>
                <div className="text-xs font-mono text-slate-500">{p.code}</div>
              </td>
              <td className="py-3 px-4 text-xs">{formatPercent(p.interest_rate_pct)} flat</td>
              <td className="py-3 px-4 text-xs whitespace-nowrap">{p.term_weeks} weeks</td>
              <td className="py-3 px-4 text-right text-xs font-mono tabular-nums whitespace-nowrap">
                {formatMoney(p.min_amount)} – {formatMoney(p.max_amount)}
              </td>
              <td className="py-3 px-4 text-xs">{formatPercent(p.processing_fee_pct)}</td>
              <td className="py-3 px-4 text-xs whitespace-nowrap">{p.grace_days} days</td>
              <td
                className={`py-3 px-4 text-xs font-medium ${
                  p.is_active ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-500'
                }`}
              >
                {p.is_active ? 'Active' : 'Inactive'}
              </td>
              <td className="py-3 px-4">
                <div className="flex justify-end gap-2">
                  <Button variant="secondary" size="sm" disabled={busy} onClick={() => toggle(p)}>
                    {p.is_active ? 'Deactivate' : 'Activate'}
                  </Button>
                  <Button variant="secondary" size="sm" onClick={() => setEditing({ product: p })}>
                    Edit
                  </Button>
                </div>
              </td>
            </tr>
          )}
        />
      </Panel>

      {editing && (
        <LoanProductForm
          product={editing.product}
          onClose={() => setEditing(null)}
          onSaved={(p) => saved(`${p.name} was ${editing.product ? 'updated' : 'created'}.`)}
        />
      )}
    </div>
  );
}
