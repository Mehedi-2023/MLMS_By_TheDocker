import React, { useEffect, useState } from 'react';
import { FileDown } from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { apiRequest } from '../services/apiClient';

interface StatementsPayload {
  generatedAt: string;
  incomeStatement: {
    interestIncome: number;
    originationFeeIncome: number;
    totalOperatingRevenue: number;
    loanLossProvision25PctPar: number;
    netOperatingIncome: number;
  };
  balanceSheet: {
    assets: {
      branchCashDrawers: number;
      grossLoanPrincipalReceivable: number;
      totalAssets: number;
    };
    liabilitiesAndEquity: {
      memberCompulsorySavings: number;
      loanLossReserve: number;
      retainedSurplusAndCapital: number;
    };
  };
  ledgerEntries: Array<{
    id: number;
    entry_code: string;
    branch_name: string;
    account_type: string;
    direction: string;
    amount: number;
    reference_type: string;
    reference_id: string;
    description: string;
    created_at: string;
  }>;
}

function fmt(n: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 2,
  }).format(n || 0);
}

export const FinancialStatementsView: React.FC = () => {
  const [data, setData] = useState<StatementsPayload | null>(null);

  useEffect(() => {
    apiRequest<StatementsPayload>('/accounting/statements').then(setData).catch(() => {});
  }, []);

  const exportStatementPdf = () => {
    if (!data) return;
    const doc = new jsPDF();
    doc.setFontSize(16);
    doc.text('Meridian Microfinance — Financial Statements', 14, 18);
    doc.setFontSize(10);
    doc.text(`Generated: ${new Date(data.generatedAt).toLocaleString()}`, 14, 25);

    autoTable(doc, {
      startY: 32,
      head: [['Income Statement Line Item', 'Amount (USD)']],
      body: [
        ['Interest Income Recognized', fmt(data.incomeStatement.interestIncome)],
        ['Loan Origination Fee Income', fmt(data.incomeStatement.originationFeeIncome)],
        ['Total Operating Revenue', fmt(data.incomeStatement.totalOperatingRevenue)],
        ['Loan Loss Provision (25% of PAR)', `(${fmt(data.incomeStatement.loanLossProvision25PctPar)})`],
        ['Net Operating Surplus', fmt(data.incomeStatement.netOperatingIncome)],
      ],
    });

    const finalY = (doc as any).lastAutoTable.finalY + 10;
    autoTable(doc, {
      startY: finalY,
      head: [['Balance Sheet Position', 'Amount (USD)']],
      body: [
        ['Branch Cash Drawers', fmt(data.balanceSheet.assets.branchCashDrawers)],
        ['Net Loan Principal Receivable', fmt(data.balanceSheet.assets.grossLoanPrincipalReceivable)],
        ['Total Institutional Assets', fmt(data.balanceSheet.assets.totalAssets)],
        ['Member Compulsory Savings', fmt(data.balanceSheet.liabilitiesAndEquity.memberCompulsorySavings)],
        ['Loan Loss Reserve', fmt(data.balanceSheet.liabilitiesAndEquity.loanLossReserve)],
        ['Retained Surplus & Capital', fmt(data.balanceSheet.liabilitiesAndEquity.retainedSurplusAndCapital)],
      ],
    });

    doc.save(`meridian-financial-statements-${new Date().toISOString().slice(0, 10)}.pdf`);
  };

  if (!data) {
    return (
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-sm text-slate-500">
        Loading financial statements...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-100">
            Financial Statements &amp; General Ledger
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Real-time Income Statement and Balance Sheet derived from atomic loan disbursements and
            repayments
          </p>
        </div>

        <button
          type="button"
          onClick={exportStatementPdf}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-medium whitespace-nowrap shrink-0"
        >
          <FileDown className="h-3.5 w-3.5" />
          Download Statements PDF
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 pb-3 border-b border-slate-100 dark:border-slate-800">
            Income Statement (Operating Summary)
          </h2>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
            <div className="py-3 flex justify-between">
              <span className="text-slate-600 dark:text-slate-300">Interest Income Recognized</span>
              <span className="font-mono tabular-nums font-medium">
                {fmt(data.incomeStatement.interestIncome)}
              </span>
            </div>
            <div className="py-3 flex justify-between">
              <span className="text-slate-600 dark:text-slate-300">Origination Fee Income</span>
              <span className="font-mono tabular-nums font-medium">
                {fmt(data.incomeStatement.originationFeeIncome)}
              </span>
            </div>
            <div className="py-3 flex justify-between font-medium">
              <span className="text-slate-900 dark:text-slate-100">Total Operating Revenue</span>
              <span className="font-mono tabular-nums">
                {fmt(data.incomeStatement.totalOperatingRevenue)}
              </span>
            </div>
            <div className="py-3 flex justify-between text-amber-700 dark:text-amber-400">
              <span>Loan Loss Provision (25% of PAR)</span>
              <span className="font-mono tabular-nums">
                ({fmt(data.incomeStatement.loanLossProvision25PctPar)})
              </span>
            </div>
            <div className="py-3 flex justify-between text-base font-semibold text-emerald-700 dark:text-emerald-400">
              <span>Net Operating Surplus</span>
              <span className="font-mono tabular-nums">
                {fmt(data.incomeStatement.netOperatingIncome)}
              </span>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 pb-3 border-b border-slate-100 dark:border-slate-800">
            Balance Sheet Position
          </h2>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
            <div className="py-3 flex justify-between">
              <span className="text-slate-600 dark:text-slate-300">Branch Cash Drawers</span>
              <span className="font-mono tabular-nums font-medium">
                {fmt(data.balanceSheet.assets.branchCashDrawers)}
              </span>
            </div>
            <div className="py-3 flex justify-between">
              <span className="text-slate-600 dark:text-slate-300">
                Net Loan Principal Receivable
              </span>
              <span className="font-mono tabular-nums font-medium">
                {fmt(data.balanceSheet.assets.grossLoanPrincipalReceivable)}
              </span>
            </div>
            <div className="py-3 flex justify-between font-semibold text-slate-900 dark:text-slate-100">
              <span>Total Assets</span>
              <span className="font-mono tabular-nums">
                {fmt(data.balanceSheet.assets.totalAssets)}
              </span>
            </div>
            <div className="py-3 flex justify-between">
              <span className="text-slate-600 dark:text-slate-300">
                Member Compulsory Savings Liability
              </span>
              <span className="font-mono tabular-nums">
                {fmt(data.balanceSheet.liabilitiesAndEquity.memberCompulsorySavings)}
              </span>
            </div>
            <div className="py-3 flex justify-between font-semibold text-teal-700 dark:text-teal-400">
              <span>Retained Surplus &amp; Equity Capital</span>
              <span className="font-mono tabular-nums">
                {fmt(data.balanceSheet.liabilitiesAndEquity.retainedSurplusAndCapital)}
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Double-Entry General Ledger
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                <th className="py-2.5 px-4 font-medium">Entry</th>
                <th className="py-2.5 px-4 font-medium">Account &amp; Reference</th>
                <th className="py-2.5 px-4 font-medium">Description</th>
                <th className="py-2.5 px-4 font-medium">Direction</th>
                <th className="py-2.5 px-4 font-medium text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {data.ledgerEntries.map((le) => (
                <tr key={le.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                  <td className="py-2.5 px-4 font-mono text-xs">{le.entry_code}</td>
                  <td className="py-2.5 px-4 text-xs">
                    <div className="font-medium text-slate-900 dark:text-slate-100">
                      {le.account_type.replace(/_/g, ' ')}
                    </div>
                    <div className="font-mono text-slate-500">
                      {le.reference_id} · {le.branch_name}
                    </div>
                  </td>
                  <td className="py-2.5 px-4 text-xs text-slate-600 dark:text-slate-300">
                    {le.description}
                  </td>
                  <td className="py-2.5 px-4 text-xs font-mono">{le.direction}</td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums font-medium">
                    {fmt(le.amount)}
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
