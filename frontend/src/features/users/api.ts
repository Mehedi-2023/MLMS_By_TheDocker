import { api } from '@/lib/apiClient';
import type { StaffRole, UserProfile } from '@/types';

export interface NewStaffUser {
  full_name: string;
  email: string;
  password: string;
  role: StaffRole;
  branch: number | null;
}

export const usersApi = {
  create: (input: NewStaffUser) => api.post<UserProfile>('/auth/users/', input),
  update: (id: number, changes: { role?: StaffRole; is_active?: boolean }) =>
    api.patch<UserProfile>(`/auth/users/${id}/`, changes),
  resetTwoFactor: (id: number) => api.post<void>(`/auth/users/${id}/reset-2fa/`),
};
