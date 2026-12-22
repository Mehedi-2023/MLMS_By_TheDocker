import { api } from '@/lib/apiClient';
import type { LoanProduct } from '@/types';

export interface LoanProductInput {
  code: string;
  name: string;
  interest_rate_pct: string;
  term_weeks: string;
  min_amount: string;
  max_amount: string;
  processing_fee_pct: string;
  grace_days: string;
}

export const loanProductsApi = {
  create: (input: LoanProductInput) => api.post<LoanProduct>('/loan-products/', input),
  update: (id: number, changes: Partial<LoanProductInput> & { is_active?: boolean }) =>
    api.patch<LoanProduct>(`/loan-products/${id}/`, changes),
};
