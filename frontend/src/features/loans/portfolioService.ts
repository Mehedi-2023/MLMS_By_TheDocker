import { apiRequest } from '@/lib/apiClient';
import type {
  AnalyticsDashboardData,
  FlatLoanQuote,
  LoanApplication,
  LoanProduct,
  LoanRecord,
  MemberRecord,
  RepaymentRecord,
} from '@/types';

export const portfolioService = {
  getAnalytics: () => apiRequest<AnalyticsDashboardData>('/analytics/dashboard'),
  listMembers: () => apiRequest<{ members: MemberRecord[] }>('/members'),
  createMember: (payload: Record<string, unknown>) =>
    apiRequest<{ id: number; memberCode: string }>('/members', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  listProducts: () => apiRequest<{ products: LoanProduct[] }>('/loan-products'),
  quoteLoan: (payload: {
    principalAmount: number;
    interestRatePct: number;
    termWeeks: number;
    processingFeePct?: number;
  }) =>
    apiRequest<{ quote: FlatLoanQuote }>('/loans/quote', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  listApplications: () => apiRequest<{ applications: LoanApplication[] }>('/loan-applications'),
  submitApplication: (payload: Record<string, unknown>) =>
    apiRequest<{ id: number; applicationNumber: string }>('/loan-applications', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  approveApplication: (id: number, reviewNotes: string) =>
    apiRequest<{ loanNumber: string }>(`/loan-applications/${id}/approve`, {
      method: 'POST',
      body: JSON.stringify({ reviewNotes }),
    }),
  rejectApplication: (id: number, reviewNotes: string) =>
    apiRequest(`/loan-applications/${id}/reject`, {
      method: 'POST',
      body: JSON.stringify({ reviewNotes }),
    }),
  listLoans: () => apiRequest<{ loans: LoanRecord[] }>('/loans'),
  getLoanSchedule: (id: number) => apiRequest<{ schedule: Array<any> }>(`/loans/${id}/schedule`),
  disburseLoan: (id: number) =>
    apiRequest<{ loanNumber: string }>(`/loans/${id}/disburse`, { method: 'POST' }),
  listRepayments: () => apiRequest<{ repayments: RepaymentRecord[] }>('/repayments'),
  recordRepayment: (payload: {
    loanId: number;
    amount: number;
    paymentChannel: string;
    notes: string;
  }) =>
    apiRequest<{ receiptNumber: string; loanNumber: string; nextOutstanding: number }>(
      '/repayments',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),
};
