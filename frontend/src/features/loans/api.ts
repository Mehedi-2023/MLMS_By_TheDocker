import { api } from '@/lib/apiClient';
import type { LoanApplication, LoanProduct, LoanQuote, LoanRecord, ScheduleRow } from '@/types';

export interface NewApplication {
  member: number;
  product: number;
  requested_amount: string;
  purpose: string;
  risk_grade: string;
}

export const loansApi = {
  quote: (product: LoanProduct, principal_amount: string) =>
    api.post<LoanQuote>('/loans/quote/', {
      principal_amount,
      interest_rate_pct: product.interest_rate_pct,
      term_weeks: product.term_weeks,
      processing_fee_pct: product.processing_fee_pct,
    }),
  submitApplication: (input: NewApplication) => api.post<LoanApplication>('/loan-applications/', input),
  approve: (id: number) => api.post<LoanRecord>(`/loan-applications/${id}/approve/`, {}),
  reject: (id: number, review_notes: string) =>
    api.post<LoanApplication>(`/loan-applications/${id}/reject/`, { review_notes }),
  disburse: (id: number) => api.post<LoanRecord>(`/loans/${id}/disburse/`),
  schedule: (id: number) => api.get<ScheduleRow[]>(`/loans/${id}/schedule/`),
};
