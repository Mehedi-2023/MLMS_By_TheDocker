/** Shapes returned by the Django API. Money and percentages are decimal strings. */
export type Decimal = string;

export type StaffRole =
  | 'Administrator'
  | 'Loan Officer'
  | 'Approving Officer'
  | 'Field Officer'
  | 'Cashier / Collection Staff';

export type UserRole = StaffRole | 'Borrower / Client';

export const STAFF_ROLES: StaffRole[] = [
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
  address: string;
}

export interface UserProfile {
  id: number;
  email: string;
  full_name: string;
  role: UserRole;
  branch: number | null;
  branch_name: string | null;
  is_active: boolean;
  two_factor_enabled: boolean;
  two_factor_required: boolean;
  last_login: string | null;
  created_at: string;
}

export interface LoanProduct {
  id: number;
  code: string;
  name: string;
  interest_method: string;
  interest_rate_pct: Decimal;
  term_weeks: number;
  min_amount: Decimal;
  max_amount: Decimal;
  processing_fee_pct: Decimal;
  grace_days: number;
  is_active: boolean;
}

export interface Catalog {
  products: LoanProduct[];
  branches: Branch[];
}

export type KycStatus = 'PENDING' | 'VERIFIED' | 'REJECTED';

export interface MemberRecord {
  id: number;
  member_code: string;
  full_name: string;
  email: string;
  occupation: string;
  monthly_income: Decimal;
  branch: number;
  branch_name: string;
  field_officer_name: string | null;
  kyc_status: KycStatus;
  savings_balance: Decimal;
  national_id_masked: string;
  phone_masked: string;
  has_login: boolean;
  active_loans_count: number;
  total_outstanding: Decimal;
  created_at: string;
}

export interface LoanQuote {
  principal_amount: Decimal;
  interest_rate_pct: Decimal;
  term_weeks: number;
  interest_amount: Decimal;
  processing_fee: Decimal;
  total_payable: Decimal;
  weekly_installment: Decimal;
}

export type ApplicationStatus = 'PENDING_REVIEW' | 'APPROVED' | 'REJECTED';

export interface LoanApplication {
  id: number;
  application_number: string;
  member: number;
  member_name: string;
  member_code: string;
  member_kyc_status: KycStatus;
  product: number;
  product_name: string;
  branch_name: string;
  requested_amount: Decimal;
  purpose: string;
  status: ApplicationStatus;
  risk_grade: string;
  submitted_by_name: string | null;
  reviewed_by_name: string | null;
  review_notes: string;
  reviewed_at: string | null;
  created_at: string;
  quote: LoanQuote;
}

export type LoanStatus = 'READY_FOR_DISBURSEMENT' | 'ACTIVE' | 'OVERDUE' | 'CLOSED';

export interface LoanRecord {
  id: number;
  loan_number: string;
  member: number;
  member_name: string;
  member_code: string;
  phone_masked: string;
  product_name: string | null;
  branch_name: string;
  field_officer_name: string | null;
  principal_amount: Decimal;
  interest_rate_pct: Decimal;
  interest_amount: Decimal;
  processing_fee: Decimal;
  total_payable: Decimal;
  term_weeks: number;
  weekly_installment: Decimal;
  paid_amount: Decimal;
  outstanding_balance: Decimal;
  status: LoanStatus;
  days_past_due: number;
  disbursed_at: string | null;
  next_due_date: string | null;
  created_at: string;
}

export interface ScheduleRow {
  id: number;
  installment_no: number;
  due_date: string;
  principal_due: Decimal;
  interest_due: Decimal;
  total_due: Decimal;
  paid_amount: Decimal;
  status: 'PENDING' | 'OVERDUE' | 'PAID';
}

export type PaymentChannel = 'FIELD_CASH' | 'MOBILE_MONEY' | 'BANK_TRANSFER';

export interface RepaymentRecord {
  id: number;
  receipt_number: string;
  loan: number;
  loan_number: string;
  loan_status: LoanStatus;
  outstanding_balance: Decimal;
  member_name: string;
  member_code: string;
  branch_name: string;
  amount: Decimal;
  principal_component: Decimal;
  interest_component: Decimal;
  payment_channel: PaymentChannel;
  collector_name: string | null;
  collector_role: string | null;
  notes: string;
  collected_at: string;
}

export interface PortfolioAnalytics {
  generated_at: string;
  kpis: {
    total_members: number;
    total_savings: Decimal;
    active_loans: number;
    overdue_loans: number;
    pending_applications: number;
    ready_for_disbursement: number;
    total_disbursed_principal: Decimal;
    active_outstanding: Decimal;
    total_collected: Decimal;
    par_amount: Decimal;
    par_ratio_pct: Decimal;
    collection_rate_pct: Decimal;
    interest_income: Decimal;
    fee_income: Decimal;
  };
  branch_breakdown: Array<{
    id: number;
    code: string;
    name: string;
    region: string;
    cash_drawer_balance: Decimal;
    member_count: number;
    outstanding_portfolio: Decimal;
    collected_total: Decimal;
  }>;
  repayment_by_channel: Array<{ payment_channel: PaymentChannel; count: number; total: Decimal }>;
  weekly_trend: Array<{ week_ending: string; disbursed: Decimal; collected: Decimal }>;
  recent_repayments: RepaymentRecord[];
}

export interface AuditVerification {
  valid: boolean;
  total_entries: number;
  broken_at_id: number | null;
}

export interface AuditLogRow {
  id: number;
  actor: number | null;
  actor_email: string;
  actor_role: string;
  action: string;
  entity_type: string;
  entity_id: string;
  ip_address: string;
  metadata_json: Record<string, unknown>;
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
