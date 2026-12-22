import { useState } from 'react';
import type { UserProfile } from '@/types';
import { ApplicationForm } from './ApplicationForm';
import { LoanPortfolio } from './LoanPortfolio';
import { ReviewQueue } from './ReviewQueue';

interface LoanWorkflowViewProps {
  user: UserProfile;
  onPortfolioChanged: () => void;
}

export function LoanWorkflowView({ user, onPortfolioChanged }: LoanWorkflowViewProps) {
  // Each step feeds the next list: submitting fills the queue, approving creates a loan.
  const [revision, setRevision] = useState(0);
  const changed = () => {
    setRevision((value) => value + 1);
    onPortfolioChanged();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-100">
          Loan Origination, Approvals &amp; Disbursements
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
          Loan Officer submits · Approving Officer reviews · Cashier disburses
        </p>
      </div>
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-5">
          <ApplicationForm user={user} onSubmitted={changed} />
        </div>
        <div className="xl:col-span-7">
          <ReviewQueue user={user} revision={revision} onReviewed={changed} />
        </div>
      </div>
      <LoanPortfolio user={user} revision={revision} onDisbursed={changed} />
    </div>
  );
}
