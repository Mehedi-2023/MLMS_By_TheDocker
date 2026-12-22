import { api, type Page } from '@/lib/apiClient';
import type { UserProfile } from '@/types';

export interface SignedIn {
  requires_2fa: false;
  token: string;
  expires_at: string;
  user: UserProfile;
}

export type LoginResult = SignedIn | { requires_2fa: true; challenge_token: string };

export interface SessionItem {
  id: string;
  ip_address: string;
  user_agent: string;
  two_factor_verified: boolean;
  last_seen_at: string;
  is_current: boolean;
}

export const authApi = {
  login: (email: string, password: string) => api.post<LoginResult>('/auth/login/', { email, password }),
  completeChallenge: (challenge_token: string, code: string) =>
    api.post<SignedIn>('/auth/2fa/challenge/', { challenge_token, code }),
  registerBorrower: (input: { email: string; full_name: string; password: string; branch: number | null }) =>
    api.post<SignedIn>('/auth/register/', input),
  me: () => api.get<UserProfile>('/auth/me/'),
  logout: () => api.post<void>('/auth/logout/'),
  beginTwoFactor: (password: string) =>
    api.post<{ secret: string; otpauth_uri: string }>('/auth/2fa/setup/', { password }),
  confirmTwoFactor: (code: string) => api.post<{ backup_codes: string[] }>('/auth/2fa/verify/', { code }),
  disableTwoFactor: (password: string) => api.post<void>('/auth/2fa/disable/', { password }),
  sessions: () => api.get<Page<SessionItem>>('/auth/sessions/', { page_size: 50 }),
  revokeSession: (id: string) => api.delete(`/auth/sessions/${id}/`),
};
