import { useState } from 'react';
import { FileDown, FileSpreadsheet } from 'lucide-react';
import { Button } from '@/components/form';
import { Notice, type Feedback } from '@/components/Notice';
import { api, errorMessage } from '@/lib/apiClient';
import { downloadCsv, downloadPdf, type ComplianceExport, type PdfReport } from './exports';

type ReportKind = PdfReport | 'CSV';

const REPORTS: Array<{ kind: ReportKind; title: string; description: string; button: string }> = [
  {
    kind: 'PORTFOLIO_PAR',
    title: 'Portfolio Summary & PAR Report (PDF)',
    description:
      'Every loan you have access to, with principal, amounts collected and the portfolio-at-risk ratio.',
    button: 'Download Portfolio PDF',
  },
  {
    kind: 'REGULATORY_COMPLIANCE',
    title: 'Regulatory Compliance & KYC Attestation (PDF)',
    description: 'Borrower KYC status and loan exposure, with the audit log verification result.',
    button: 'Download Compliance PDF',
  },
  {
    kind: 'DELINQUENCY_SCHEDULE',
    title: 'Delinquency & Overdue Aging Schedule (PDF)',
    description: 'Overdue loans only, with days past due and branch exposure.',
    button: 'Download Overdue PDF',
  },
  {
    kind: 'CSV',
    title: 'Machine-Readable Compliance Ledger (CSV)',
    description: 'The same loan data for spreadsheets, auditors and regulatory filings.',
    button: 'Download Compliance CSV',
  },
];

export function ReportsComplianceView() {
  const [busy, setBusy] = useState<ReportKind | null>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);

  const run = async (kind: ReportKind) => {
    setBusy(kind);
    setFeedback(null);
    try {
      const data = await api.get<ComplianceExport>('/reports/compliance-export/');
      const filename = kind === 'CSV' ? downloadCsv(data) : await downloadPdf(kind, data);
      setFeedback({ type: 'ok', text: `Exported ${filename}. The export was recorded in the audit log.` });
    } catch (err) {
      setFeedback({ type: 'err', text: errorMessage(err) });
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-100">PDF &amp; Compliance Reports</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
          Each export verifies the audit log first and is itself recorded
        </p>
      </div>
      {feedback && <Notice type={feedback.type}>{feedback.text}</Notice>}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {REPORTS.map((report) => {
          const Icon = report.kind === 'CSV' ? FileSpreadsheet : FileDown;
          return (
            <div
              key={report.kind}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col justify-between"
            >
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">{report.title}</h2>
                <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {report.description}
                </p>
              </div>
              <div className="mt-5">
                <Button disabled={busy !== null} onClick={() => run(report.kind)}>
                  <Icon className="h-3.5 w-3.5" />
                  {busy === report.kind ? 'Generating...' : report.button}
                </Button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
