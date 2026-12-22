import React, { useState } from 'react';
import { RefreshCw } from 'lucide-react';
import type { AnalyticsDashboardData, UserProfile } from '../types';

interface AnalyticsDashboardProps {
  data: AnalyticsDashboardData | null;
  loading: boolean;
  sseConnected: boolean;
  user: UserProfile;
  onRefresh: () => void;
  onNavigate: (view: 'field-collection' | 'loans' | 'reports') => void;
}

function fmtCurrency(val: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 2,
  }).format(val || 0);
}

export const AnalyticsDashboard: React.FC<AnalyticsDashboardProps> = ({
  data,
  loading,
  sseConnected,
  user,
  onRefresh,
  onNavigate,
}) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (!data && loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-28 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 animate-pulse"
            />
          ))}
        </div>
        <div className="h-72 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 animate-pulse" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center">
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Unable to load portfolio analytics.
        </p>
        <button
          type="button"
          onClick={onRefresh}
          className="mt-4 px-4 py-2 rounded-lg bg-teal-700 text-white text-xs font-medium"
        >
          Retry Sync
        </button>
      </div>
    );
  }

  const { kpis, branchBreakdown, repaymentByChannel, weeklyTrend, recentRepayments } = data;
  const maxTrendValue = Math.max(
    1000,
    ...weeklyTrend.map((w) => Math.max(w.disbursed, w.collected))
  );

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-100">
            Real-Time Portfolio Analytics
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Role: {user.role} · {user.branchName || 'All Branches'} ·{' '}
            {sseConnected ? 'Live Event Stream Connected' : 'Manual Sync Mode'} · Updated{' '}
            {new Date(data.generatedAt).toLocaleTimeString()}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {['Field Officer', 'Cashier / Collection Staff', 'Administrator'].includes(user.role) && (
            <button
              type="button"
              onClick={() => onNavigate('field-collection')}
              className="px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-medium whitespace-nowrap shrink-0"
            >
              Record Consumer Payment
            </button>
          )}
          <button
            type="button"
            onClick={onRefresh}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium whitespace-nowrap shrink-0"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
        </div>
      </div>

      {/* Primary 4-Column KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Active Outstanding Portfolio
          </div>
          <div className="mt-2 text-2xl font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {fmtCurrency(kpis.activeOutstandingPortfolio)}
          </div>
          <div className="mt-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {kpis.activeLoans} active loans · {fmtCurrency(kpis.totalDisbursedPrincipal)} disbursed
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Total Collected &amp; Recovery Rate
          </div>
          <div className="mt-2 text-2xl font-semibold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
            {fmtCurrency(kpis.totalCollected)}
          </div>
          <div className="mt-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            Recovery ratio: {kpis.collectionRatePct.toFixed(1)}% · Nominal
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Portfolio at Risk (Overdue)
          </div>
          <div
            className={`mt-2 text-2xl font-semibold font-mono tabular-nums ${
              kpis.parRatioPct > 10
                ? 'text-red-600 dark:text-red-400'
                : 'text-amber-600 dark:text-amber-400'
            }`}
          >
            {kpis.parRatioPct.toFixed(2)}%
          </div>
          <div className="mt-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {kpis.overdueLoans} overdue accounts · {fmtCurrency(kpis.parAmount)} exposure
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Net Interest &amp; Fee Income
          </div>
          <div className="mt-2 text-2xl font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {fmtCurrency(kpis.interestIncome + kpis.feeIncome)}
          </div>
          <div className="mt-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {kpis.pendingApplications} pending review · {kpis.readyForDisbursement} ready payout
          </div>
        </div>
      </div>

      {/* Main Chart + Repayment Channels */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                8-Week Disbursements vs. Collections
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Hover bars to inspect weekly capital outflow and field recovery
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-slate-600 dark:text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-slate-800 dark:bg-slate-300" />
                Disbursed
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-teal-600 dark:bg-teal-400" />
                Collected
              </span>
            </div>
          </div>

          <div className="mt-6">
            <div className="grid grid-cols-8 gap-3 items-end h-52 pt-4">
              {weeklyTrend.map((point, idx) => {
                const dPct = Math.max(4, Math.round((point.disbursed / maxTrendValue) * 100));
                const cPct = Math.max(4, Math.round((point.collected / maxTrendValue) * 100));
                return (
                  <div
                    key={point.label}
                    onMouseEnter={() => setHoveredIdx(idx)}
                    onMouseLeave={() => setHoveredIdx(null)}
                    className="relative flex flex-col items-center h-full justify-end group"
                  >
                    {hoveredIdx === idx && (
                      <div className="absolute -top-2 z-20 px-2.5 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-[11px] font-mono tabular-nums whitespace-nowrap shadow-sm">
                        D: {fmtCurrency(point.disbursed)} · C: {fmtCurrency(point.collected)}
                      </div>
                    )}
                    <div className="flex items-end gap-1.5 w-full justify-center h-40">
                      <div
                        style={{ height: `${point.disbursed > 0 ? dPct : 2}%` }}
                        className="w-3.5 sm:w-4 rounded-t bg-slate-800 dark:bg-slate-300 transition-opacity group-hover:opacity-85"
                      />
                      <div
                        style={{ height: `${point.collected > 0 ? cPct : 2}%` }}
                        className="w-3.5 sm:w-4 rounded-t bg-teal-600 dark:bg-teal-400 transition-opacity group-hover:opacity-85"
                      />
                    </div>
                    <span className="mt-2 text-[11px] font-mono text-slate-500 dark:text-slate-400">
                      {point.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Channel Mix & Quick Actions */}
        <div className="xl:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Repayment Channel Breakdown
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Verified receipts across field and branch tellers
            </p>

            <div className="mt-5 space-y-4">
              {repaymentByChannel.length === 0 ? (
                <p className="text-xs text-slate-500">No repayments recorded yet.</p>
              ) : (
                repaymentByChannel.map((ch) => {
                  const share =
                    kpis.totalCollected > 0
                      ? Math.min(100, Math.round((ch.total / kpis.totalCollected) * 100))
                      : 0;
                  return (
                    <div key={ch.channel}>
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="font-medium text-slate-800 dark:text-slate-200">
                          {ch.channel.replace(/_/g, ' ')}
                        </span>
                        <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300">
                          {fmtCurrency(ch.total)} ({ch.count})
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          style={{ width: `${share}%` }}
                          className="h-full bg-teal-700 dark:bg-teal-500 rounded-full"
                        />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
            <span className="text-slate-500 dark:text-slate-400">
              {kpis.totalMembers} Members · {fmtCurrency(kpis.totalSavings)} Savings
            </span>
            <button
              type="button"
              onClick={() => onNavigate('reports')}
              className="text-teal-700 dark:text-teal-400 font-medium hover:underline whitespace-nowrap shrink-0"
            >
              Export PDF
            </button>
          </div>
        </div>
      </div>

      {/* Branch Breakdown + Recent Live Repayments */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Branch Portfolio &amp; Cash Drawers
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4 font-medium">Branch</th>
                  <th className="py-3 px-4 font-medium text-right">Members</th>
                  <th className="py-3 px-4 font-medium text-right">Outstanding</th>
                  <th className="py-3 px-4 font-medium text-right">Collected</th>
                  <th className="py-3 px-4 font-medium text-right">Cash Drawer</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {branchBreakdown.map((b) => (
                  <tr key={b.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900 dark:text-slate-100">{b.name}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {b.code} · {b.region}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                      {b.member_count}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100">
                      {fmtCurrency(b.outstanding_portfolio)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                      {fmtCurrency(b.collected_total)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                      {fmtCurrency(b.cash_drawer_balance)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="xl:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Latest Consumer Repayments
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('loans')}
              className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline whitespace-nowrap shrink-0"
            >
              All Loans
            </button>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {recentRepayments.length === 0 ? (
              <div className="p-6 text-xs text-slate-500">No repayments recorded yet.</div>
            ) : (
              recentRepayments.map((r) => (
                <div key={r.receipt_number} className="px-5 py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                      {r.member_name}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {r.receipt_number} · {r.loan_number} · {r.payment_channel.replace(/_/g, ' ')}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-sm font-mono font-medium tabular-nums text-emerald-700 dark:text-emerald-400">
                      +{fmtCurrency(r.amount)}
                    </div>
                    <div className="text-[11px] font-mono text-slate-400">
                      {new Date(r.collected_at).toLocaleDateString()}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
