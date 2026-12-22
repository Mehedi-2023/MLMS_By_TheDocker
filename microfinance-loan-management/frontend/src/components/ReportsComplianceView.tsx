import React, { useState } from 'react';
import { FileDown, FileSpreadsheet, ShieldCheck } from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { apiRequest } from '../services/apiClient';
import type { AnalyticsDashboardData } from '../types';

interface ExportPayload {
  reportType: string;
  generatedAt: string;
  generatedBy: string;
  analytics: AnalyticsDashboardData;
  loans: Array<{
    loan_number: string;
    member_code: string;
    member_name: string;
    kyc_status: string;
    branch_name: string;
    product_name: string;
    principal_amount: number;
    interest_amount: number;
    total_payable: number;
    paid_amount: number;
    outstanding_balance: number;
    status: string;
    days_past_due: number;
  }>;
  auditIntegrity: {
    valid: boolean;
    totalEntries: number;
    brokenAtId: number | null;
  };
}

export const ReportsComplianceView: React.FC = () => {
  const [busy, setBusy] = useState<string | null>(null);
  const [lastExport, setLastExport] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const runPdfExport = async (
    reportType: 'PORTFOLIO_PAR' | 'REGULATORY_COMPLIANCE' | 'DELINQUENCY_SCHEDULE'
  ) => {
    setBusy(reportType);
    setError(null);
    try {
      const payload = await apiRequest<ExportPayload>(`/reports/export?type=${reportType}`);
      const doc = new jsPDF({ orientation: 'landscape' });

      const titleMap = {
        PORTFOLIO_PAR: 'Meridian Microfinance — Portfolio & PAR Summary Report',
        REGULATORY_COMPLIANCE: 'Meridian Microfinance — Regulatory Compliance & KYC Audit Report',
        DELINQUENCY_SCHEDULE: 'Meridian Microfinance — Overdue & Delinquency Aging Report',
      };

      doc.setFontSize(15);
      doc.text(titleMap[reportType], 14, 16);
      doc.setFontSize(9);
      doc.text(
        `Generated: ${new Date(payload.generatedAt).toLocaleString()} · By: ${payload.generatedBy}`,
        14,
        22
      );
      doc.text(
        `Audit Chain Integrity: ${payload.auditIntegrity.valid ? 'VERIFIED' : 'ALERT'} (${payload.auditIntegrity.totalEntries} immutable records) · PAR Ratio: ${payload.analytics.kpis.parRatioPct}%`,
        14,
        27
      );

      const rows =
        reportType === 'DELINQUENCY_SCHEDULE'
          ? payload.loans.filter((l) => l.status === 'OVERDUE' || l.days_past_due > 0)
          : payload.loans;

      autoTable(doc, {
        startY: 33,
        head: [
          [
            'Loan #',
            'Member',
            'KYC',
            'Branch',
            'Product',
            'Principal',
            'Payable',
            'Collected',
            'Outstanding',
            'Status (DPD)',
          ],
        ],
        body: rows.map((l) => [
          l.loan_number,
          `${l.member_name} (${l.member_code})`,
          l.kyc_status,
          l.branch_name,
          l.product_name,
          `$${l.principal_amount.toLocaleString()}`,
          `$${l.total_payable.toLocaleString()}`,
          `$${l.paid_amount.toLocaleString()}`,
          `$${l.outstanding_balance.toLocaleString()}`,
          l.days_past_due > 0 ? `${l.status} (${l.days_past_due}d)` : l.status,
        ]),
        styles: { fontSize: 8 },
      });

      const filename = `meridian-${reportType.toLowerCase()}-${new Date().toISOString().slice(0, 10)}.pdf`;
      doc.save(filename);
      setLastExport(`Exported ${filename} (logged to immutable audit trail).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'PDF export failed.');
    } finally {
      setBusy(null);
    }
  };

  const runCsvExport = async () => {
    setBusy('CSV');
    setError(null);
    try {
      const payload = await apiRequest<ExportPayload>('/reports/export?type=REGULATORY_CSV');
      const headers = [
        'Loan Number',
        'Member Code',
        'Member Name',
        'KYC Status',
        'Branch',
        'Product',
        'Principal',
        'Interest',
        'Total Payable',
        'Paid',
        'Outstanding',
        'Status',
        'Days Past Due',
      ];
      const csvRows = [
        headers.join(','),
        ...payload.loans.map((l) =>
          [
            l.loan_number,
            l.member_code,
            `"${l.member_name.replace(/"/g, '""')}"`,
            l.kyc_status,
            `"${l.branch_name.replace(/"/g, '""')}"`,
            `"${l.product_name.replace(/"/g, '""')}"`,
            l.principal_amount,
            l.interest_amount,
            l.total_payable,
            l.paid_amount,
            l.outstanding_balance,
            l.status,
            l.days_past_due,
          ].join(',')
        ),
      ];
      const blob = new Blob([csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `meridian-compliance-ledger-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      setLastExport('Exported compliance CSV ledger (logged to immutable audit trail).');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'CSV export failed.');
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-100">
          Exportable PDF &amp; Regulatory Compliance Reports
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
          Every compliance export is cryptographically attested against the audit log chain and
          recorded
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 text-red-700 text-xs px-4 py-3">
          {error}
        </div>
      )}
      {lastExport && (
        <div className="rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300 text-xs px-4 py-3 flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 shrink-0" />
          <span>{lastExport}</span>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Portfolio Summary &amp; PAR Report (PDF)
            </h2>
            <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Full loan portfolio breakdown across all branches, principal disbursed, interest
              earned, collections, and Portfolio-at-Risk ratio.
            </p>
          </div>
          <div className="mt-5">
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => runPdfExport('PORTFOLIO_PAR')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-medium"
            >
              <FileDown className="h-3.5 w-3.5" />
              {busy === 'PORTFOLIO_PAR' ? 'Generating PDF...' : 'Download Portfolio PDF'}
            </button>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Regulatory Compliance &amp; KYC Attestation (PDF)
            </h2>
            <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Central bank compliance package combining verified borrower KYC flags, loan exposure,
              and SHA-256 audit log chain verification status.
            </p>
          </div>
          <div className="mt-5">
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => runPdfExport('REGULATORY_COMPLIANCE')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-medium"
            >
              <FileDown className="h-3.5 w-3.5" />
              {busy === 'REGULATORY_COMPLIANCE' ? 'Generating PDF...' : 'Download Compliance PDF'}
            </button>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Delinquency &amp; Overdue Aging Schedule (PDF)
            </h2>
            <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Targeted list of past-due accounts with Days Past Due (DPD), branch exposure, and
              field recovery priority.
            </p>
          </div>
          <div className="mt-5">
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => runPdfExport('DELINQUENCY_SCHEDULE')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium"
            >
              <FileDown className="h-3.5 w-3.5" />
              {busy === 'DELINQUENCY_SCHEDULE' ? 'Generating PDF...' : 'Download Overdue PDF'}
            </button>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Machine-Readable Compliance Ledger (CSV)
            </h2>
            <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Structured UTF-8 CSV export for external regulatory filings, statutory auditors, and
              spreadsheet reconciliation.
            </p>
          </div>
          <div className="mt-5">
            <button
              type="button"
              disabled={busy !== null}
              onClick={runCsvExport}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              {busy === 'CSV' ? 'Exporting CSV...' : 'Download Compliance CSV'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
