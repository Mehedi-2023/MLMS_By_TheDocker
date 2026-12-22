import type { Decimal } from '@/types';

export interface FinancialStatements {
  income_statement: {
    interest_income: Decimal;
    fee_income: Decimal;
    total_revenue: Decimal;
    loan_loss_provision: Decimal;
    net_income: Decimal;
  };
  balance_sheet: {
    branch_cash: Decimal;
    bank_and_mobile_money: Decimal;
    loan_receivables: Decimal;
    loan_loss_reserve: Decimal;
    total_assets: Decimal;
    member_savings: Decimal;
    branch_capital: Decimal;
    retained_surplus: Decimal;
    total_liabilities_and_equity: Decimal;
  };
  is_balanced: boolean;
}

export interface StatementLine {
  label: string;
  amount: Decimal;
  /** Subtracted from the total, shown in brackets. */
  deduction?: boolean;
  total?: boolean;
}

/** One definition of the statement lines, used by both the screen and the PDF. */
export function incomeStatementLines({ income_statement: s }: FinancialStatements): StatementLine[] {
  return [
    { label: 'Interest Income', amount: s.interest_income },
    { label: 'Origination Fee Income', amount: s.fee_income },
    { label: 'Total Operating Revenue', amount: s.total_revenue, total: true },
    { label: 'Loan Loss Provision (25% of overdue balance)', amount: s.loan_loss_provision, deduction: true },
    { label: 'Net Operating Surplus', amount: s.net_income, total: true },
  ];
}

export function balanceSheetLines({ balance_sheet: s }: FinancialStatements): StatementLine[] {
  return [
    { label: 'Branch Cash Drawers', amount: s.branch_cash },
    { label: 'Bank & Mobile Money', amount: s.bank_and_mobile_money },
    { label: 'Loan Principal Receivable', amount: s.loan_receivables },
    { label: 'Loan Loss Reserve', amount: s.loan_loss_reserve, deduction: true },
    { label: 'Total Assets', amount: s.total_assets, total: true },
    { label: 'Member Savings', amount: s.member_savings },
    { label: 'Branch Capital', amount: s.branch_capital },
    { label: 'Retained Surplus', amount: s.retained_surplus },
    { label: 'Total Liabilities & Equity', amount: s.total_liabilities_and_equity, total: true },
  ];
}
