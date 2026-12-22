import { api, type Page } from '@/lib/apiClient';
import type { UserProfile } from '@/types';

/** The reply also carries the token for other API clients; the website relies on its cookie. */
export interface SignedIn {
  user: UserProfile;
}

export type AccountType = 'staff' | 'customer';

export interface SessionItem {
  id: string;
  ip_address: string;
  user_agent: string;
  last_seen_at: string;
  is_current: boolean;
}

export const authApi = {
  login: (email: string, password: string, account_type: AccountType) =>
    api.post<SignedIn>('/auth/login/', { email, password, account_type }),
  registerBorrower: (input: { email: string; full_name: string; password: string; branch: number | null }) =>
    api.post<SignedIn>('/auth/register/', input),
  current: () => api.get<{ user: UserProfile | null }>('/auth/session/'),
  logout: () => api.post<void>('/auth/logout/'),
  sessions: () => api.get<Page<SessionItem>>('/auth/sessions/', { page_size: 50 }),
  revokeSession: (id: string) => api.delete(`/auth/sessions/${id}/`),
};
