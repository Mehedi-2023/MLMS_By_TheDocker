import { ChevronRight } from 'lucide-react';
import { formatMoney, formatPercent } from '@/lib/format';
import type { LoanProduct } from '@/types';
import { defaultAmount } from './defaultAmount';

/** Illustration only. The application form asks the server for the exact quote. */
function sampleQuote(product: LoanProduct) {
  const principal = defaultAmount(product);
  const interest = (principal * Number(product.interest_rate_pct)) / 100;
  return { principal, weekly: (principal + interest) / product.term_weeks };
}

export function RateCards({ products, onSelect }: { products: LoanProduct[]; onSelect: (product: LoanProduct) => void }) {
  return (
    <section
      id="rates"
      className="max-w-[1320px] mx-auto px-4 sm:px-8 py-16 border-b border-slate-200 dark:border-slate-800"
    >
      <div className="flex flex-wrap items-end justify-between gap-4 mb-10">
        <div>
          <p className="text-xs font-medium text-teal-700 dark:text-teal-400">
            03. Loan Rate Cards
          </p>
          <h2 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Published Flat-Rate Credit Schedules
          </h2>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Select any loan tier to pre-fill the application calculator below.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
        {products.map((p) => {
          const sample = sampleQuote(p);

          return (
            <div
              key={p.id}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col justify-between"
            >
              <div>
                <div className="text-xs font-mono text-slate-500 dark:text-slate-400">
                  {p.code} · {p.term_weeks} Weeks
                </div>
                <h3 className="mt-1.5 text-lg font-semibold text-slate-900 dark:text-slate-100">
                  {p.name}
                </h3>
                <div className="mt-4 flex items-baseline gap-1.5">
                  <span className="text-3xl font-semibold font-mono tabular-nums text-teal-700 dark:text-teal-400">
                    {formatPercent(p.interest_rate_pct)}
                  </span>
                  <span className="text-xs text-slate-500">flat rate / term</span>
                </div>

                <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Loan Range</span>
                    <span className="font-mono tabular-nums font-medium">
                      {formatMoney(p.min_amount)} – {formatMoney(p.max_amount)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Origination Fee</span>
                    <span className="font-mono tabular-nums">{formatPercent(p.processing_fee_pct)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Grace Window</span>
                    <span className="font-mono tabular-nums">{p.grace_days} days</span>
                  </div>
                  <div className="flex justify-between pt-1 text-slate-800 dark:text-slate-200">
                    <span>Example ({formatMoney(sample.principal)})</span>
                    <span className="font-mono tabular-nums font-semibold">
                      {formatMoney(sample.weekly)}/wk
                    </span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onSelect(p)}
                className="mt-6 w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-teal-700 hover:text-white hover:border-teal-700 text-xs font-medium transition-colors whitespace-nowrap"
              >
                Apply with {p.code}
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
}
