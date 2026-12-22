import { useState, type FormEvent } from 'react';
import { Check, Eye, X } from 'lucide-react';
import { Button, Field, TextInput } from '@/components/form';
import { Modal } from '@/components/Modal';
import { Notice, type Feedback } from '@/components/Notice';
import { can } from '@/lib/access';
import { errorMessage } from '@/lib/apiClient';
import type { MemberRecord, UserProfile } from '@/types';
import { membersApi, type MemberPii } from './api';
import { KycBadge } from './KycBadge';

interface MemberDetailProps {
  member: MemberRecord;
  user: UserProfile;
  onClose: () => void;
  onChanged: (member: MemberRecord) => void;
}

/** Identity check for one member: view personal data, decide KYC, link a borrower login. */
export function MemberDetail({ member, user, onClose, onChanged }: MemberDetailProps) {
  const [pii, setPii] = useState<MemberPii | null>(null);
  const [email, setEmail] = useState(member.email);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);

  const run = async (action: () => Promise<void>, done?: string) => {
    setBusy(true);
    setFeedback(null);
    try {
      await action();
      if (done) setFeedback({ type: 'ok', text: done });
    } catch (err) {
      setFeedback({ type: 'err', text: errorMessage(err) });
    } finally {
      setBusy(false);
    }
  };

  const review = (status: 'VERIFIED' | 'REJECTED') =>
    run(async () => onChanged(await membersApi.reviewKyc(member.id, status)), `KYC marked as ${status.toLowerCase()}.`);

  const link = (event: FormEvent) => {
    event.preventDefault();
    void run(async () => onChanged(await membersApi.linkAccount(member.id, email)), `Linked to ${email}.`);
  };

  const details: Array<[string, string]> = [
    ['National ID', pii?.national_id ?? member.national_id_masked],
    ['Phone', pii?.phone ?? member.phone_masked],
    ['Address', pii?.address ?? 'Hidden'],
    ['Bank account', pii ? pii.bank_account || 'Not provided' : 'Hidden'],
  ];

  return (
    <Modal title={member.full_name} subtitle={`${member.member_code} · ${member.branch_name}`} onClose={onClose}>
      <div className="mt-4 space-y-5 text-sm">
        {feedback && <Notice type={feedback.type}>{feedback.text}</Notice>}

        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {details.map(([label, value]) => (
            <div key={label}>
              <dt className="text-xs text-slate-500">{label}</dt>
              <dd className="font-mono text-xs mt-0.5 break-words">{value}</dd>
            </div>
          ))}
        </dl>

        {can(user, 'members.review') && !pii && (
          <div className="flex flex-wrap items-center gap-3">
            <Button
              variant="secondary"
              disabled={busy}
              onClick={() => run(async () => setPii(await membersApi.pii(member.id)))}
            >
              <Eye className="h-3.5 w-3.5" />
              Show full details
            </Button>
            <span className="text-xs text-slate-500">Viewing is recorded in the audit log.</span>
          </div>
        )}

        <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs">
            <KycBadge status={member.kyc_status} />
          </span>
          {can(user, 'members.review') && (
            <div className="flex gap-2">
              {member.kyc_status !== 'VERIFIED' && (
                <Button disabled={busy} onClick={() => review('VERIFIED')}>
                  <Check className="h-3.5 w-3.5" />
                  Verify KYC
                </Button>
              )}
              {member.kyc_status !== 'REJECTED' && (
                <Button variant="danger" disabled={busy} onClick={() => review('REJECTED')}>
                  <X className="h-3.5 w-3.5" />
                  Reject KYC
                </Button>
              )}
            </div>
          )}
        </div>

        {can(user, 'members.link') && !member.has_login && (
          <form
            onSubmit={link}
            className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-end gap-3"
          >
            <div className="flex-1 min-w-[200px]">
              <Field label="Link a registered borrower login (check their ID first)">
                <TextInput type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
              </Field>
            </div>
            <Button type="submit" variant="secondary" disabled={busy}>
              Link Login
            </Button>
          </form>
        )}
      </div>
    </Modal>
  );
}
