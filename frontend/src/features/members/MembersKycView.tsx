import { useState } from 'react';
import { Lock, Plus } from 'lucide-react';
import { Button, Select, TextInput } from '@/components/form';
import { Notice } from '@/components/Notice';
import { DataTable, Panel } from '@/components/table';
import { can } from '@/lib/access';
import { formatMoney } from '@/lib/format';
import { useDebounced } from '@/lib/useDebounced';
import { usePagedList } from '@/lib/usePagedList';
import type { Branch, MemberRecord, UserProfile } from '@/types';
import { KycBadge } from './KycBadge';
import { MemberDetail } from './MemberDetail';
import { MemberForm } from './MemberForm';

interface MembersKycViewProps {
  user: UserProfile;
  branches: Branch[];
  onPortfolioChanged: () => void;
}

export function MembersKycView({ user, branches, onPortfolioChanged }: MembersKycViewProps) {
  const [search, setSearch] = useState('');
  const [kycStatus, setKycStatus] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [selected, setSelected] = useState<MemberRecord | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const members = usePagedList<MemberRecord>('/members/', { search: useDebounced(search), kyc_status: kycStatus });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-100">
            Client Portfolio &amp; Encrypted KYC Registry
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 flex items-center gap-1.5">
            <Lock className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" />
            National ID, phone, address and bank account are stored encrypted
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <TextInput
            type="search"
            aria-label="Search members"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, code or email..."
            className="!w-60"
          />
          <Select
            aria-label="KYC status"
            value={kycStatus}
            onChange={(e) => setKycStatus(e.target.value)}
            className="!w-36"
          >
            <option value="">All KYC</option>
            <option value="PENDING">Pending</option>
            <option value="VERIFIED">Verified</option>
            <option value="REJECTED">Rejected</option>
          </Select>
          {can(user, 'members.create') && (
            <Button onClick={() => setShowCreate(true)}>
              <Plus className="h-3.5 w-3.5" />
              Onboard Member
            </Button>
          )}
        </div>
      </div>

      {message && <Notice type="ok">{message}</Notice>}

      <Panel>
        <DataTable
          list={members}
          empty="No members found."
          columns={[
            { label: 'Member' },
            { label: 'KYC Identity' },
            { label: 'Branch & Trade' },
            { label: 'Monthly Income', align: 'right' },
            { label: 'Savings', align: 'right' },
            { label: 'Loan Exposure', align: 'right' },
            { label: 'Action', align: 'right' },
          ]}
          row={(m) => (
            <tr key={m.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
              <td className="py-3 px-4">
                <div className="font-medium text-slate-900 dark:text-slate-100">{m.full_name}</div>
                <div className="text-xs font-mono text-slate-500">
                  {m.member_code} · {m.email}
                </div>
              </td>
              <td className="py-3 px-4 text-xs">
                <div className="font-mono text-slate-800 dark:text-slate-200">
                  {m.national_id_masked} · {m.phone_masked}
                </div>
                <KycBadge status={m.kyc_status} />
              </td>
              <td className="py-3 px-4 text-xs">
                <div className="text-slate-900 dark:text-slate-100">{m.occupation}</div>
                <div className="text-slate-500">{m.branch_name}</div>
              </td>
              <td className="py-3 px-4 text-right font-mono tabular-nums">{formatMoney(m.monthly_income)}</td>
              <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                {formatMoney(m.savings_balance)}
              </td>
              <td className="py-3 px-4 text-right font-mono tabular-nums font-medium">
                {formatMoney(m.total_outstanding)} ({m.active_loans_count})
              </td>
              <td className="py-3 px-4 text-right">
                <Button variant="secondary" onClick={() => setSelected(m)} size="sm">
                  {m.kyc_status === 'PENDING' && can(user, 'members.review') ? 'Review KYC' : 'View'}
                </Button>
              </td>
            </tr>
          )}
        />
      </Panel>

      {showCreate && (
        <MemberForm
          user={user}
          branches={branches}
          onClose={() => setShowCreate(false)}
          onCreated={(member) => {
            setShowCreate(false);
            setMessage(`${member.full_name} was added as ${member.member_code}.`);
            members.reload();
            onPortfolioChanged();
          }}
        />
      )}
      {selected && (
        <MemberDetail
          member={selected}
          user={user}
          onClose={() => setSelected(null)}
          onChanged={(member) => {
            setSelected(member);
            members.reload();
          }}
        />
      )}
    </div>
  );
}
