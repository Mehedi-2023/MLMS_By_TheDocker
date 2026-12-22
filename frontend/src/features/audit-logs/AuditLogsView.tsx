import { useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { Button, TextInput } from '@/components/form';
import { Notice } from '@/components/Notice';
import { DataTable, Panel } from '@/components/table';
import { can } from '@/lib/access';
import { api, errorMessage } from '@/lib/apiClient';
import { formatDateTime } from '@/lib/format';
import { useDebounced } from '@/lib/useDebounced';
import { usePagedList } from '@/lib/usePagedList';
import type { AuditLogRow, AuditVerification, UserProfile } from '@/types';

export function AuditLogsView({ user }: { user: UserProfile }) {
  const [search, setSearch] = useState('');
  const logs = usePagedList<AuditLogRow>('/audit-logs/', { search: useDebounced(search) }, 50);
  const [verification, setVerification] = useState<AuditVerification | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const verify = async () => {
    setBusy(true);
    setError(null);
    try {
      setVerification(await api.get<AuditVerification>('/audit-logs/verify/'));
      logs.reload();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-100">
            Administrative &amp; Security Audit Logs
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Append-only, hash-chained record of sign-ins, access changes, loans, payments and exports
          </p>
        </div>
        <div className="flex items-center gap-3">
          <TextInput
            type="search"
            aria-label="Search audit logs"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Action, email or record ID..."
            className="!w-60"
          />
          {can(user, 'audit.verify') && (
            <Button onClick={verify} disabled={busy}>
              <ShieldCheck className="h-3.5 w-3.5" />
              {busy ? 'Verifying...' : 'Verify Hash Chain'}
            </Button>
          )}
        </div>
      </div>

      {error && <Notice type="err">{error}</Notice>}
      {verification && (
        <Notice type={verification.valid ? 'ok' : 'err'}>
          {verification.valid
            ? `Integrity verified: all ${verification.total_entries} entries form an unbroken chain.`
            : verification.broken_at_id
              ? `Integrity break detected at audit entry #${verification.broken_at_id}.`
              : 'Integrity break detected: entries are missing from the log.'}
        </Notice>
      )}

      <Panel>
        <DataTable
          list={logs}
          empty="No matching entries."
          columns={[
            { label: 'Timestamp' },
            { label: 'Actor & Role' },
            { label: 'Action & Target' },
            { label: 'Details' },
            { label: 'Integrity Hash' },
          ]}
          row={(row) => {
            const details = JSON.stringify(row.metadata_json);
            return (
              <tr key={row.id} className="text-xs hover:bg-slate-50 dark:hover:bg-slate-800/50">
                <td className="py-2.5 px-4 font-mono text-slate-500 whitespace-nowrap">
                  {formatDateTime(row.created_at)}
                </td>
                <td className="py-2.5 px-4">
                  <div className="font-medium text-slate-900 dark:text-slate-100">{row.actor_email}</div>
                  <div className="text-slate-500">
                    {row.actor_role} · {row.ip_address}
                  </div>
                </td>
                <td className="py-2.5 px-4">
                  <div className="font-mono font-medium text-teal-700 dark:text-teal-400">{row.action}</div>
                  <div className="font-mono text-slate-500">
                    {row.entity_type} · {row.entity_id}
                  </div>
                </td>
                <td
                  className="py-2.5 px-4 font-mono text-[11px] text-slate-600 dark:text-slate-300 max-w-xs truncate"
                  title={details}
                >
                  {details}
                </td>
                <td className="py-2.5 px-4 font-mono text-[11px] text-slate-400" title={row.integrity_hash}>
                  {row.integrity_hash.slice(0, 14)}...
                </td>
              </tr>
            );
          }}
        />
      </Panel>
    </div>
  );
}
