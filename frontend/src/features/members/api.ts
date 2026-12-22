import { api } from '@/lib/apiClient';
import type { MemberRecord } from '@/types';

export interface NewMember {
  full_name: string;
  email: string;
  occupation: string;
  monthly_income: string;
  branch: number;
  national_id: string;
  phone: string;
  address: string;
  bank_account: string;
}

export interface MemberPii {
  national_id: string;
  phone: string;
  address: string;
  bank_account: string;
}

export const membersApi = {
  create: (input: NewMember) => api.post<MemberRecord>('/members/', input),
  /** Unmasked personal data. The server records every call in the audit log. */
  pii: (id: number) => api.get<MemberPii>(`/members/${id}/pii/`),
  reviewKyc: (id: number, kyc_status: 'VERIFIED' | 'REJECTED') =>
    api.post<MemberRecord>(`/members/${id}/kyc-review/`, { kyc_status }),
  linkAccount: (id: number, email: string) => api.post<MemberRecord>(`/members/${id}/link-account/`, { email }),
};
