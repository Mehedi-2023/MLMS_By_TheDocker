import type { ReactNode } from 'react';
import type { PagedList } from '@/lib/usePagedList';
import { Button } from './form';
import { Notice } from './Notice';

export function Panel({ title, actions, children }: { title?: string; actions?: ReactNode; children: ReactNode }) {
  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
      {title && (
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">{title}</h2>
          {actions}
        </div>
      )}
      {children}
    </div>
  );
}

export interface Column {
  label: string;
  align?: 'right';
}

interface DataTableProps<T> {
  list: PagedList<T>;
  columns: Column[];
  empty: string;
  /** Returns one <tr>. */
  row: (item: T) => ReactNode;
}

/** Table for a paged list, with its loading, empty and error states. */
export function DataTable<T>({ list, columns, empty, row }: DataTableProps<T>) {
  return (
    <>
      {list.error && (
        <div className="p-4">
          <Notice type="err">
            {list.error}{' '}
            <button type="button" onClick={list.reload} className="font-medium underline">
              Retry
            </button>
          </Notice>
        </div>
      )}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-sm" aria-busy={list.loading}>
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
              {columns.map((column) => (
                <th
                  key={column.label}
                  className={`py-3 px-4 font-medium ${column.align === 'right' ? 'text-right' : ''}`}
                >
                  {column.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {list.items.map(row)}
            {list.items.length === 0 && !list.error && (
              <tr>
                <td colSpan={columns.length} className="py-6 px-4 text-xs text-slate-500">
                  {list.loading ? 'Loading...' : empty}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <Pager list={list} />
    </>
  );
}

export function Pager({ list }: { list: PagedList<unknown> }) {
  if (list.pageCount <= 1) return null;
  return (
    <div className="px-4 py-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3 text-xs text-slate-500">
      <span className="tabular-nums">
        Page {list.page} of {list.pageCount} · {list.count} records
      </span>
      <div className="flex gap-2">
        <Button variant="secondary" disabled={list.page <= 1} onClick={() => list.setPage(list.page - 1)}>
          Previous
        </Button>
        <Button variant="secondary" disabled={list.page >= list.pageCount} onClick={() => list.setPage(list.page + 1)}>
          Next
        </Button>
      </div>
    </div>
  );
}
