import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatMoney, todayStamp } from '@/lib/format';
import { lastTableEnd } from '@/lib/pdf';
import { balanceSheetLines, incomeStatementLines, type FinancialStatements, type StatementLine } from './statements';

function tableBody(lines: StatementLine[]): string[][] {
  return lines.map((line) => [
    line.label,
    line.deduction ? `(${formatMoney(line.amount)})` : formatMoney(line.amount),
  ]);
}

export function exportStatementsPdf(statements: FinancialStatements): void {
  const doc = new jsPDF();
  doc.setFontSize(16);
  doc.text('Meridian Microfinance - Financial Statements', 14, 18);
  doc.setFontSize(10);
  doc.text(`Generated: ${new Date().toLocaleString()}`, 14, 25);
  autoTable(doc, {
    startY: 32,
    head: [['Income Statement', 'Amount (USD)']],
    body: tableBody(incomeStatementLines(statements)),
  });
  autoTable(doc, {
    startY: lastTableEnd(doc) + 10,
    head: [['Balance Sheet', 'Amount (USD)']],
    body: tableBody(balanceSheetLines(statements)),
  });
  doc.save(`meridian-financial-statements-${todayStamp()}.pdf`);
}
