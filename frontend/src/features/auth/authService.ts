import { apiRequest } from '@/lib/apiClient';
import type { AuthStatusResponse, UserProfile, UserRole } from '@/types';

export const authService = {
  getStatus: () => apiRequest<AuthStatusResponse>('/auth/status'),
  bootstrapAdmin: (payload: {
    fullName: string;
    email: string;
    password: string;
    branchId: number;
    passcode?: string;
    seedDemoData: boolean;
  }) =>
    apiRequest<{ token: string; user: UserProfile }>('/auth/bootstrap', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  register: (payload: {
    fullName: string;
    email: string;
    password: string;
    role: UserRole;
    branchId: number;
  }) =>
    apiRequest<{ token: string; user: UserProfile }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  login: (email: string, password: string) =>
    apiRequest<{
      requires2fa: boolean;
      challengeToken?: string;
      email?: string;
      token?: string;
      user?: UserProfile;
    }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  verifyChallenge: (challengeToken: string, code: string) =>
    apiRequest<{ token: string; user: UserProfile }>('/auth/2fa/challenge', {
      method: 'POST',
      body: JSON.stringify({ challengeToken, code }),
    }),
  me: () => apiRequest<{ user: UserProfile }>('/auth/me'),
  logout: () => apiRequest('/auth/logout', { method: 'POST' }),
};
