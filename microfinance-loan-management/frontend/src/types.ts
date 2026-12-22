export type StaffRole =
  | 'Administrator'
  | 'Loan Officer'
  | 'Approving Officer'
  | 'Field Officer'
  | 'Cashier / Collection Staff';

export type UserRole = StaffRole | 'Borrower / Client';

export const ALL_ROLES: StaffRole[] = [
  'Administrator',
  'Loan Officer',
  'Approving Officer',
  'Field Officer',
  'Cashier / Collection Staff',
];

export interface Branch {
  id: number;
  code: string;
  name: string;
  region: string;
  address?: string;
  cash_drawer_balance?: number;
}

export interface UserProfile {
  id: number;
  fullName: string;
  email: string;
  role: UserRole;
  branchId: number | null;
  branchName: string | null;
  isActive: boolean;
  twoFactorEnabled: boolean;
  twoFactorRequired: boolean;
  lastLoginAt: string | null;
  createdAt: string;
}

export interface AuthStatusResponse {
  initialized: boolean;
  hasAdmin: boolean;
  totalUsers: number;
  envPasscodeConfigured: boolean;
  encryptionKeyConfigured: boolean;
  smtpConfigured: boolean;
  roles: UserRole[];
  branches: Branch[];
}

export interface LoanProduct {
  id: number;
  code: string;
  name: string;
  interest_method: string;
  interest_rate_pct: number;
  term_weeks: number;
  min_amount: number;
  max_amount: number;
  processing_fee_pct: number;
  grace_days: number;
  is_active: number;
}

export interface MemberRecord {
  id: number;
  memberCode: string;
  fullName: string;
  nationalIdMasked: string;
  phoneMasked: string;
  nationalId: string;
  phone: string;
  address: string;
  bankAccount: string;
  email: string;
  occupation: string;
  monthlyIncome: number;
  branchId: number;
  branchName: string;
  fieldOfficerName: string | null;
  kycStatus: string;
  savingsBalance: number;
  activeLoansCount: number;
  totalOutstanding: number;
  createdAt: string;
}

export interface FlatLoanQuote {
  principalAmount: number;
  interestRatePct: number;
  termWeeks: number;
  interestAmount: number;
  processingFee: number;
  totalPayable: number;
  weeklyInstallment: number;
}

export interface LoanApplication {
  id: number;
  application_number: string;
  member_id: number;
  member_name: string;
  member_code: string;
  product_id: number;
  product_name: string;
  interest_rate_pct: number;
  term_weeks: number;
  branch_id: number;
  branch_name: string;
  requested_amount: number;
  purpose: string;
  status: 'PENDING_REVIEW' | 'APPROVED' | 'REJECTED';
  risk_grade: string;
  submitted_by_name: string | null;
  reviewed_by_name: string | null;
  review_notes: string | null;
  reviewed_at: string | null;
  created_at: string;
  quote: FlatLoanQuote;
}

export interface LoanRecord {
  id: number;
  loan_number: string;
  application_id: number | null;
  member_id: number;
  member_name: string;
  member_code: string;
  phone_masked: string;
  product_name: string;
  branch_id: number;
  branch_name: string;
  field_officer_name: string | null;
  principal_amount: number;
  interest_rate_pct: number;
  interest_amount: number;
  processing_fee: number;
  total_payable: number;
  term_weeks: number;
  weekly_installment: number;
  paid_amount: number;
  outstanding_balance: number;
  status: 'READY_FOR_DISBURSEMENT' | 'ACTIVE' | 'OVERDUE' | 'CLOSED';
  days_past_due: number;
  disbursed_at: string | null;
  next_due_date: string | null;
  created_at: string;
}

export interface RepaymentRecord {
  id: number;
  receipt_number: string;
  loan_id: number;
  loan_number: string;
  member_name: string;
  member_code: string;
  branch_name: string;
  amount: number;
  principal_component: number;
  interest_component: number;
  payment_channel: string;
  collector_name: string | null;
  collector_role: string | null;
  notes: string | null;
  collected_at: string;
}

export interface AnalyticsDashboardData {
  generatedAt: string;
  kpis: {
    totalMembers: number;
    totalSavings: number;
    activeLoans: number;
    overdueLoans: number;
    pendingApplications: number;
    readyForDisbursement: number;
    totalDisbursedPrincipal: number;
    activeOutstandingPortfolio: number;
    totalCollected: number;
    parAmount: number;
    parRatioPct: number;
    collectionRatePct: number;
    interestIncome: number;
    feeIncome: number;
  };
  branchBreakdown: Array<{
    id: number;
    code: string;
    name: string;
    region: string;
    cash_drawer_balance: number;
    member_count: number;
    outstanding_portfolio: number;
    collected_total: number;
  }>;
  repaymentByChannel: Array<{
    channel: string;
    count: number;
    total: number;
  }>;
  weeklyTrend: Array<{
    label: string;
    disbursed: number;
    collected: number;
  }>;
  recentRepayments: Array<{
    receipt_number: string;
    amount: number;
    payment_channel: string;
    collected_at: string;
    loan_number: string;
    member_name: string;
    collector_name: string | null;
  }>;
}

export interface AuditLogRow {
  id: number;
  actor_id: number | null;
  actor_email: string;
  actor_role: string;
  action: string;
  entity_type: string;
  entity_id: string;
  ip_address: string;
  metadata_json: string;
  prev_hash: string;
  integrity_hash: string;
  created_at: string;
}

export type ActiveView =
  | 'dashboard'
  | 'field-collection'
  | 'members'
  | 'loans'
  | 'statements'
  | 'reports'
  | 'alerts'
  | 'users'
  | 'audit-logs'
  | 'api-docs';
