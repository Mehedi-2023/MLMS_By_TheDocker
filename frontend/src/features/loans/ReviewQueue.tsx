import { useState, type FormEvent } from 'react';
import { Check } from 'lucide-react';
import { Button, Field, Select, TextInput } from '@/components/form';
import { Modal } from '@/components/Modal';
import { Notice, type Feedback } from '@/components/Notice';
import { DataTable, Panel } from '@/components/table';
import { KycBadge } from '@/features/members/KycBadge';
import { can } from '@/lib/access';
import { errorMessage } from '@/lib/apiClient';
import { formatCode, formatMoney } from '@/lib/format';
import { usePagedList } from '@/lib/usePagedList';
import type { ApplicationStatus, LoanApplication, UserProfile } from '@/types';
import { loansApi } from './api';

const STATUS_STYLES: Record<ApplicationStatus, string> = {
  APPROVED: 'text-emerald-700 dark:text-emerald-400',
  REJECTED: 'text-red-600',
  PENDING_REVIEW: 'text-amber-600',
};

interface ReviewQueueProps {
  user: UserProfile;
  revision: number;
  onReviewed: () => void;
}

export function ReviewQueue({ user, revision, onReviewed }: ReviewQueueProps) {
  const [status, setStatus] = useState<ApplicationStatus | ''>('PENDING_REVIEW');
  const applications = usePagedList<LoanApplication>('/loan-applications/', { status }, 10, revision);
  const [declining, setDeclining] = useState<LoanApplication | null>(null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const canReview = can(user, 'applications.review');

  const decide = async (action: () => Promise<string>) => {
    setBusy(true);
    setFeedback(null);
    try {
      setFeedback({ type: 'ok', text: await action() });
      onReviewed();
    } catch (err) {
      setFeedback({ type: 'err', text: errorMessage(err) });
      applications.reload();
    } finally {
      setBusy(false);
      setDeclining(null);
    }
  };

  const approve = (application: LoanApplication) =>
    decide(async () => {
      const loan = await loansApi.approve(application.id);
      return `${application.application_number} approved. ${loan.loan_number} is ready for the cashier to disburse.`;
    });

  const decline = (application: LoanApplication, reason: string) =>
    decide(async () => {
      await loansApi.reject(application.id, reason);
      return `${application.application_number} declined.`;
    });

  return (
    <Panel
      title="Credit Committee Review Queue"
      actions={
        <Select
          aria-label="Application status"
          value={status}
          onChange={(e) => setStatus(e.target.value as ApplicationStatus | '')}
          className="!w-40"
        >
          <option value="PENDING_REVIEW">Pending review</option>
          <option value="APPROVED">Approved</option>
          <option value="REJECTED">Rejected</option>
          <option value="">All</option>
        </Select>
      }
    >
      {feedback && (
        <div className="p-4">
          <Notice type={feedback.type}>{feedback.text}</Notice>
        </div>
      )}
      <DataTable
        list={applications}
        empty="No applications with this status."
        columns={[
          { label: 'Application' },
          { label: 'Product & Purpose' },
          { label: 'Amount', align: 'right' },
          { label: 'Status' },
          { label: 'Decision', align: 'right' },
        ]}
        row={(a) => (
          <tr key={a.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
            <td className="py-3 px-4">
              <div className="font-medium text-slate-900 dark:text-slate-100">{a.member_name}</div>
              <div className="text-xs font-mono text-slate-500">
                {a.application_number} · Risk: {a.risk_grade}
              </div>
            </td>
            <td className="py-3 px-4 text-xs">
              <div className="text-slate-900 dark:text-slate-100">{a.product_name}</div>
              <div className="text-slate-500 truncate max-w-[200px]" title={a.purpose}>
                {a.purpose}
              </div>
            </td>
            <td className="py-3 px-4 text-right font-mono tabular-nums font-medium">
              {formatMoney(a.requested_amount)}
            </td>
            <td className="py-3 px-4 text-xs">
              <div className={`font-medium ${STATUS_STYLES[a.status]}`}>{formatCode(a.status)}</div>
              {a.member_kyc_status !== 'VERIFIED' && <KycBadge status={a.member_kyc_status} />}
            </td>
            <td className="py-3 px-4 text-right">
              {a.status === 'PENDING_REVIEW' && canReview ? (
                <div className="inline-flex items-center gap-1.5">
                  <Button
                    disabled={busy || a.member_kyc_status !== 'VERIFIED'}
                    title={a.member_kyc_status === 'VERIFIED' ? undefined : 'Verify KYC in Members & KYC first'}
                    onClick={() => approve(a)}
                    size="sm"
                  >
                    <Check className="h-3 w-3" />
                    Approve
                  </Button>
                  <Button variant="danger" disabled={busy} onClick={() => setDeclining(a)} size="sm">
                    Decline
                  </Button>
                </div>
              ) : (
                <span className="text-xs text-slate-400" title={a.review_notes || undefined}>
                  {a.reviewed_by_name || 'Awaiting Approval'}
                </span>
              )}
            </td>
          </tr>
        )}
      />
      {declining && (
        <DeclineDialog
          application={declining}
          busy={busy}
          onClose={() => setDeclining(null)}
          onConfirm={(reason) => decline(declining, reason)}
        />
      )}
    </Panel>
  );
}

interface DeclineDialogProps {
  application: LoanApplication;
  busy: boolean;
  onClose: () => void;
  onConfirm: (reason: string) => void;
}

function DeclineDialog({ application, busy, onClose, onConfirm }: DeclineDialogProps) {
  const [reason, setReason] = useState('');
  const submit = (event: FormEvent) => {
    event.preventDefault();
    onConfirm(reason);
  };
  return (
    <Modal
      title="Decline Application"
      subtitle={`${application.application_number} · ${application.member_name}`}
      width="md"
      onClose={onClose}
    >
      <form onSubmit={submit} className="mt-4 space-y-4">
        <Field label="Reason (kept with the application)">
          <TextInput required autoFocus maxLength={1000} value={reason} onChange={(e) => setReason(e.target.value)} />
        </Field>
        <div className="flex justify-end gap-3">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="danger" disabled={busy}>
            Decline Application
          </Button>
        </div>
      </form>
    </Modal>
  );
}
