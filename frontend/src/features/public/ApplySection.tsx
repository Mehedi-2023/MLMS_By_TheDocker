import { useCallback, useEffect, useState } from 'react';
import { ArrowRight, Lock } from 'lucide-react';
import { Button } from '@/components/form';
import { Notice } from '@/components/Notice';
import type { AuthMode } from '@/features/auth/AuthPortal';
import { useLoanQuote } from '@/features/loans/useLoanQuote';
import { isStaff } from '@/lib/access';
import { errorMessage } from '@/lib/apiClient';
import { formatMoney, formatPercent } from '@/lib/format';
import type { Catalog, LoanProduct, UserProfile } from '@/types';
import { portalApi, type BorrowerOverview } from './api';
import { BorrowerApplicationForm } from './BorrowerApplicationForm';
import { BorrowerStatus } from './BorrowerStatus';

interface ApplySectionProps {
  user: UserProfile | null;
  catalog: Catalog;
  product: LoanProduct | undefined;
  amount: string;
  onProductChange: (id: number) => void;
  onAmountChange: (amount: string) => void;
  onOpenAuth: (mode: AuthMode) => void;
  onOpenWorkspace: () => void;
}

export function ApplySection(props: ApplySectionProps) {
  const { user, product, amount, onOpenAuth, onOpenWorkspace } = props;
  const quote = useLoanQuote(product, amount);
  const figures = quote && [
    ['Principal', quote.principal_amount],
    [`Total Interest (${formatPercent(quote.interest_rate_pct)})`, quote.interest_amount],
    ['Total Payable', quote.total_payable],
    [`Weekly (${quote.term_weeks} weeks)`, quote.weekly_installment],
    ['Fee, deducted at disbursement', quote.processing_fee],
  ];

  return (
    <section id="apply" className="max-w-[1320px] mx-auto px-4 sm:px-8 py-16">
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
        <div className="xl:col-span-5">
          <p className="text-xs font-medium text-teal-700 dark:text-teal-400">05. Borrower Loan Application</p>
          <h2 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-100 text-balance">
            Apply Online After Registering Your Account
          </h2>
          <p className="mt-3 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            Register as a borrower, preview your exact weekly installment, and send your loan request directly to our
            credit committee.
          </p>
          {figures && (
            <div className="mt-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-3">
              <div className="text-xs font-medium text-slate-500">Flat-Rate Schedule Preview</div>
              <div className="grid grid-cols-2 gap-4 text-xs">
                {figures.map(([label, value]) => (
                  <div key={label}>
                    <div className="text-slate-500">{label}</div>
                    <div className="text-base font-mono font-semibold tabular-nums mt-0.5">{formatMoney(value)}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="xl:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8">
          {!user ? (
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                <Lock className="h-4 w-4 text-teal-700 dark:text-teal-400" />
                Registration Required to Submit a Loan Application
              </div>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                Create a borrower account, or sign in, so we can keep your identity details encrypted and show you the
                status of your application.
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Button onClick={() => onOpenAuth('register')} size="lg">
                  Register to Apply
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
                <Button variant="secondary" onClick={() => onOpenAuth('login')} className="py-2.5">
                  Already Registered? Sign In
                </Button>
              </div>
            </div>
          ) : isStaff(user) ? (
            <div className="space-y-4">
              <p className="text-sm text-slate-600 dark:text-slate-300">
                Online applications are for borrower accounts. Staff submit applications for members in the workspace.
              </p>
              <Button onClick={onOpenWorkspace}>Open Workspace</Button>
            </div>
          ) : (
            <BorrowerArea {...props} user={user} />
          )}
        </div>
      </div>
    </section>
  );
}

function BorrowerArea({ user, ...props }: ApplySectionProps & { user: UserProfile }) {
  const [overview, setOverview] = useState<BorrowerOverview | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setOverview(await portalApi.overview());
      setError(null);
    } catch (err) {
      setError(errorMessage(err));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load, user.id]);

  if (error) {
    return (
      <Notice type="err">
        {error}{' '}
        <button type="button" onClick={load} className="font-medium underline">
          Retry
        </button>
      </Notice>
    );
  }
  // The form depends on whether a member record exists, so wait for the answer.
  if (!overview) return <p className="text-xs text-slate-500">Loading your account...</p>;

  if (!props.catalog.products.length || !props.catalog.branches.length) {
    return (
      <>
        <Notice type="warn">Your account is ready. Online applications are not open yet; please check back soon.</Notice>
        <BorrowerStatus overview={overview} />
      </>
    );
  }

  return (
    <>
      <BorrowerApplicationForm
        user={user}
        catalog={props.catalog}
        member={overview.member}
        product={props.product}
        amount={props.amount}
        onProductChange={props.onProductChange}
        onAmountChange={props.onAmountChange}
        onSubmitted={load}
      />
      <BorrowerStatus overview={overview} />
    </>
  );
}
