import { api } from '@/lib/apiClient';
import type { Branch, Decimal } from '@/types';

export interface BranchRecord extends Branch {
  cash_drawer_balance: Decimal;
}

export type BranchInput = Pick<Branch, 'code' | 'name' | 'region' | 'address'>;

export const branchesApi = {
  create: (input: BranchInput) => api.post<BranchRecord>('/organization/', input),
  update: (id: number, input: BranchInput) => api.patch<BranchRecord>(`/organization/${id}/`, input),
  /** A positive amount is paid into the drawer, a negative one is taken out. */
  adjustCash: (branch: number, amount: string, reason: string) =>
    api.post<BranchRecord>('/cash/adjustments/', { branch, amount, reason }),
};
