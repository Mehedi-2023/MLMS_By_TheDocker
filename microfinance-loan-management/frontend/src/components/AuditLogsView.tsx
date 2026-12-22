import React, { useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { apiRequest } from '../services/apiClient';
import type { AuditLogRow, UserProfile } from '../types';

export const AuditLogsView: React.FC<{ user: UserProfile }> = ({ user }) => {
  const [logs, setLogs] = useState<AuditLogRow[]>([]);
  const [filter, setFilter] = useState('');
  const [verification, setVerification] = useState<{
    valid: boolean;
    totalEntries: number;
    brokenAtId: number | null;
  } | null>(null);

  const loadLogs = async (actionFilter = filter) => {
    const query = actionFilter ? `?action=${encodeURIComponent(actionFilter)}` : '';
    const res = await apiRequest<{ logs: AuditLogRow[] }>(`/audit-logs${query}`);
    setLogs(res.logs);
  };

  useEffect(() => {
    loadLogs('');
  }, []);

  const handleVerifyChain = async () => {
    const res = await apiRequest<{
      valid: boolean;
      totalEntries: number;
      brokenAtId: number | null;
    }>('/audit-logs/verify');
    setVerification(res);
    await loadLogs(filter);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-100">
            Immutable Administrative &amp; Security Audit Logs
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Append-only SHA-256 hash-chained log recording all authentication, RBAC, loan, and
            export events
          </p>
        </div>

        <div className="flex items-center gap-3">
          <input
            type="text"
            value={filter}
            onChange={(e) => {
              setFilter(e.target.value);
              loadLogs(e.target.value);
            }}
            placeholder="Filter action (e.g. REPAYMENT)..."
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs w-56"
          />
          {user.role === 'Administrator' && (
            <button
              type="button"
              onClick={handleVerifyChain}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-medium whitespace-nowrap shrink-0"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              Verify Hash Chain
            </button>
          )}
        </div>
      </div>

      {verification && (
        <div
          className={`rounded-lg border px-4 py-3 text-xs ${
            verification.valid
              ? 'border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300'
              : 'border-red-200 bg-red-50 text-red-700'
          }`}
        >
          {verification.valid
            ? `Cryptographic Integrity Verified: All ${verification.totalEntries} audit log entries form an unbroken SHA-256 chain.`
            : `Integrity break detected at audit entry #${verification.brokenAtId}.`}
        </div>
      )}

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4 font-medium">Timestamp</th>
                <th className="py-3 px-4 font-medium">Actor &amp; Role</th>
                <th className="py-3 px-4 font-medium">Action &amp; Target</th>
                <th className="py-3 px-4 font-medium">Metadata</th>
                <th className="py-3 px-4 font-medium">Integrity Hash</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {logs.map((row) => (
                <tr key={row.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                  <td className="py-2.5 px-4 font-mono text-slate-500 whitespace-nowrap">
                    {new Date(row.created_at).toLocaleString()}
                  </td>
                  <td className="py-2.5 px-4">
                    <div className="font-medium text-slate-900 dark:text-slate-100">
                      {row.actor_email}
                    </div>
                    <div className="text-slate-500">
                      {row.actor_role} · {row.ip_address}
                    </div>
                  </td>
                  <td className="py-2.5 px-4">
                    <div className="font-mono font-medium text-teal-700 dark:text-teal-400">
                      {row.action}
                    </div>
                    <div className="font-mono text-slate-500">
                      {row.entity_type} · {row.entity_id}
                    </div>
                  </td>
                  <td className="py-2.5 px-4 font-mono text-[11px] text-slate-600 dark:text-slate-300 max-w-xs truncate">
                    {row.metadata_json}
                  </td>
                  <td className="py-2.5 px-4 font-mono text-[11px] text-slate-400">
                    {row.integrity_hash.slice(0, 14)}...
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
