import type { AuditVerification, Decimal, PortfolioAnalytics } from '@/types';
import { formatMoney, todayStamp } from '@/lib/format';

export type PdfReport = 'PORTFOLIO_PAR' | 'REGULATORY_COMPLIANCE' | 'DELINQUENCY_SCHEDULE';

export interface ComplianceExport {
  generated_at: string;
  generated_by: string;
  analytics: PortfolioAnalytics;
  loans: Array<{
    loan_number: string;
    member_code: string;
    member_name: string;
    kyc_status: string;
    branch_name: string;
    product_name: string | null;
    principal_amount: Decimal;
    interest_amount: Decimal;
    total_payable: Decimal;
    paid_amount: Decimal;
    outstanding_balance: Decimal;
    status: string;
    days_past_due: number;
  }>;
  audit_integrity: AuditVerification;
}

const TITLES: Record<PdfReport, string> = {
  PORTFOLIO_PAR: 'Meridian Microfinance - Portfolio & PAR Summary Report',
  REGULATORY_COMPLIANCE: 'Meridian Microfinance - Regulatory Compliance & KYC Audit Report',
  DELINQUENCY_SCHEDULE: 'Meridian Microfinance - Overdue & Delinquency Aging Report',
};

/** Returns the file name. */
export async function downloadPdf(report: PdfReport, data: ComplianceExport): Promise<string> {
  // Loaded on demand: the PDF library is large and rarely needed.
  const [{ default: jsPDF }, { default: autoTable }] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ]);
  const doc = new jsPDF({ orientation: 'landscape' });
  const { audit_integrity: audit, analytics } = data;
  doc.setFontSize(15);
  doc.text(TITLES[report], 14, 16);
  doc.setFontSize(9);
  doc.text(`Generated: ${new Date(data.generated_at).toLocaleString()} | By: ${data.generated_by}`, 14, 22);
  doc.text(
    `Audit log: ${audit.valid ? 'VERIFIED' : 'ALERT'} (${audit.total_entries} entries) | PAR ratio: ${analytics.kpis.par_ratio_pct}%`,
    14,
    27
  );

  const loans = report === 'DELINQUENCY_SCHEDULE' ? data.loans.filter((l) => l.status === 'OVERDUE') : data.loans;
  autoTable(doc, {
    startY: 33,
    head: [
      ['Loan #', 'Member', 'KYC', 'Branch', 'Product', 'Principal', 'Payable', 'Collected', 'Outstanding', 'Status (DPD)'],
    ],
    body: loans.map((l) => [
      l.loan_number,
      `${l.member_name} (${l.member_code})`,
      l.kyc_status,
      l.branch_name,
      l.product_name ?? '',
      formatMoney(l.principal_amount),
      formatMoney(l.total_payable),
      formatMoney(l.paid_amount),
      formatMoney(l.outstanding_balance),
      l.days_past_due > 0 ? `${l.status} (${l.days_past_due}d)` : l.status,
    ]),
    styles: { fontSize: 8 },
  });

  const filename = `meridian-${report.toLowerCase()}-${todayStamp()}.pdf`;
  doc.save(filename);
  return filename;
}

function csvCell(value: string | number | null): string {
  let text = String(value ?? '');
  // Borrowers choose their own name, and a spreadsheet would run "=..." as a formula.
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function toCsv(data: ComplianceExport): string {
  const columns: Array<[string, (loan: ComplianceExport['loans'][number]) => string | number | null]> = [
    ['Loan Number', (l) => l.loan_number],
    ['Member Code', (l) => l.member_code],
    ['Member Name', (l) => l.member_name],
    ['KYC Status', (l) => l.kyc_status],
    ['Branch', (l) => l.branch_name],
    ['Product', (l) => l.product_name],
    ['Principal', (l) => l.principal_amount],
    ['Interest', (l) => l.interest_amount],
    ['Total Payable', (l) => l.total_payable],
    ['Paid', (l) => l.paid_amount],
    ['Outstanding', (l) => l.outstanding_balance],
    ['Status', (l) => l.status],
    ['Days Past Due', (l) => l.days_past_due],
  ];
  return [
    columns.map(([header]) => header).join(','),
    ...data.loans.map((loan) => columns.map(([, value]) => csvCell(value(loan))).join(',')),
  ].join('\r\n');
}

/** Returns the file name. */
export function downloadCsv(data: ComplianceExport): string {
  const filename = `meridian-compliance-ledger-${todayStamp()}.csv`;
  // The byte-order mark makes Excel read the file as UTF-8.
  const url = URL.createObjectURL(new Blob(['\uFEFF', toCsv(data)], { type: 'text/csv;charset=utf-8;' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
  return filename;
}
