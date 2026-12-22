import { api } from '@/lib/apiClient';
import type { Catalog, LoanApplication, LoanRecord, MemberRecord } from '@/types';

export type BorrowerMember = Pick<MemberRecord, 'member_code' | 'full_name' | 'kyc_status'>;
export type BorrowerApplication = Pick<
  LoanApplication,
  'id' | 'application_number' | 'product_name' | 'branch_name' | 'requested_amount' | 'purpose' | 'status'
>;
export type BorrowerLoan = Pick<
  LoanRecord,
  'id' | 'loan_number' | 'product_name' | 'outstanding_balance' | 'weekly_installment' | 'status' | 'next_due_date'
>;

export interface BorrowerOverview {
  member: BorrowerMember | null;
  applications: BorrowerApplication[];
  loans: BorrowerLoan[];
}

export interface BorrowerIdentity {
  branch: number;
  national_id: string;
  phone: string;
  address: string;
  occupation: string;
  monthly_income: string;
}

export interface BorrowerApplicationInput extends Partial<BorrowerIdentity> {
  product: number;
  requested_amount: string;
  purpose: string;
}

export const portalApi = {
  catalog: () => api.get<Catalog>('/portal/catalog/'),
  overview: () => api.get<BorrowerOverview>('/portal/overview/'),
  apply: (input: BorrowerApplicationInput) => api.post<BorrowerApplication>('/portal/applications/', input),
};
