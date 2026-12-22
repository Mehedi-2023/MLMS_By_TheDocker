import type { ReactNode } from 'react';

export interface Feedback {
  type: 'ok' | 'err';
  text: string;
}

const STYLES = {
  ok: 'border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300',
  err: 'border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-300',
  warn: 'border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300',
};

export function Notice({ type, children }: { type: keyof typeof STYLES; children: ReactNode }) {
  return (
    <div role={type === 'err' ? 'alert' : 'status'} className={`rounded-lg border px-4 py-3 text-xs ${STYLES[type]}`}>
      {children}
    </div>
  );
}
