import React, { useEffect, useState } from 'react';
import { Check, KeyRound, Laptop, ShieldAlert, ShieldCheck, Trash2, X } from 'lucide-react';
import { apiRequest } from '../services/apiClient';
import type { UserProfile } from '../types';

interface SecurityModalProps {
  user: UserProfile;
  onClose: () => void;
  onUserUpdated: () => Promise<void>;
}

interface SessionItem {
  id: string;
  ipAddress: string;
  userAgent: string;
  twoFactorVerified: boolean;
  expiresAt: string;
  lastSeenAt: string;
  revokedAt: string | null;
  createdAt: string;
  isCurrent: boolean;
}

export const SecurityModal: React.FC<SecurityModalProps> = ({
  user,
  onClose,
  onUserUpdated,
}) => {
  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [setupData, setSetupData] = useState<{
    secret: string;
    otpauthUri: string;
    qrDataUrl: string;
    backupCodes: string[];
  } | null>(null);
  const [verifyCode, setVerifyCode] = useState('');
  const [disablePassword, setDisablePassword] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const loadSessions = async () => {
    try {
      const res = await apiRequest<{ sessions: SessionItem[] }>('/auth/sessions');
      setSessions(res.sessions);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadSessions();
  }, []);

  const handleStart2fa = async () => {
    setError(null);
    setMessage(null);
    setLoading(true);
    try {
      const data = await apiRequest<{
        secret: string;
        otpauthUri: string;
        qrDataUrl: string;
        backupCodes: string[];
      }>('/auth/2fa/setup', { method: 'POST' });
      setSetupData(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start 2FA setup.');
    } finally {
      setLoading(false);
    }
  };

  const handleConfirm2fa = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await apiRequest('/auth/2fa/verify-setup', {
        method: 'POST',
        body: JSON.stringify({ code: verifyCode }),
      });
      setSetupData(null);
      setVerifyCode('');
      setMessage('Two-factor authentication is now active on your account.');
      await onUserUpdated();
      await loadSessions();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid verification code.');
    } finally {
      setLoading(false);
    }
  };

  const handleDisable2fa = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await apiRequest('/auth/2fa/disable', {
        method: 'POST',
        body: JSON.stringify({ password: disablePassword }),
      });
      setDisablePassword('');
      setMessage('Two-factor authentication has been disabled.');
      await onUserUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not disable 2FA.');
    } finally {
      setLoading(false);
    }
  };

  const handleRevokeSession = async (sessionId: string) => {
    try {
      await apiRequest(`/auth/sessions/${sessionId}`, { method: 'DELETE' });
      await loadSessions();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to revoke session.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
        <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              Account Security &amp; Two-Factor Authentication
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {user.fullName} · {user.role} · {user.email}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Close security settings"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {error && (
          <div className="mt-4 border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 text-sm px-4 py-2.5 rounded-lg">
            {error}
          </div>
        )}
        {message && (
          <div className="mt-4 border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 text-sm px-4 py-2.5 rounded-lg">
            {message}
          </div>
        )}

        {/* 2FA Section */}
        <div className="mt-5 pb-5 border-b border-slate-200 dark:border-slate-800">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              {user.twoFactorEnabled ? (
                <ShieldCheck className="h-5 w-5 text-emerald-600" />
              ) : (
                <ShieldAlert className="h-5 w-5 text-amber-600" />
              )}
              <div>
                <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  Authenticator App (RFC 6238 TOTP)
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  {user.twoFactorEnabled
                    ? 'Active — 6-digit verification required on every sign-in.'
                    : 'Not enrolled — enroll Google Authenticator, 1Password, or Authy.'}
                </div>
              </div>
            </div>

            {!user.twoFactorEnabled && !setupData && (
              <button
                type="button"
                onClick={handleStart2fa}
                disabled={loading}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-medium whitespace-nowrap shrink-0"
              >
                <KeyRound className="h-3.5 w-3.5" />
                Enable 2FA
              </button>
            )}
          </div>

          {setupData && (
            <div className="mt-4 p-4 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-center">
                <div className="bg-white p-2 rounded-lg border border-slate-200 w-fit mx-auto sm:mx-0">
                  <img
                    src={setupData.qrDataUrl}
                    alt="TOTP QR Code"
                    className="h-36 w-36"
                  />
                </div>
                <div className="sm:col-span-2 space-y-2 text-xs">
                  <p className="font-medium text-slate-900 dark:text-slate-100">
                    1. Scan QR code or enter manual key in your authenticator app:
                  </p>
                  <div className="font-mono text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-3 py-2 rounded select-all break-all text-slate-800 dark:text-slate-200">
                    {setupData.secret}
                  </div>
                  <p className="font-medium text-slate-900 dark:text-slate-100 pt-1">
                    2. Save single-use recovery backup codes:
                  </p>
                  <div className="grid grid-cols-3 gap-1.5 font-mono text-[11px] text-slate-700 dark:text-slate-300">
                    {setupData.backupCodes.map((code) => (
                      <span
                        key={code}
                        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-2 py-1 rounded text-center"
                      >
                        {code}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <form onSubmit={handleConfirm2fa} className="flex flex-wrap items-end gap-3">
                <div className="flex-1 min-w-[180px]">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    3. Enter 6-digit code to activate
                  </label>
                  <input
                    type="text"
                    required
                    value={verifyCode}
                    onChange={(e) => setVerifyCode(e.target.value)}
                    placeholder="000000"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-sm"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-medium whitespace-nowrap shrink-0"
                >
                  <Check className="h-3.5 w-3.5" />
                  Confirm &amp; Activate
                </button>
              </form>
            </div>
          )}

          {user.twoFactorEnabled && (
            <form onSubmit={handleDisable2fa} className="mt-4 flex flex-wrap items-end gap-3">
              <div className="flex-1 min-w-[200px]">
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Confirm password to disable 2FA
                </label>
                <input
                  type="password"
                  required
                  value={disablePassword}
                  onChange={(e) => setDisablePassword(e.target.value)}
                  placeholder="Current password"
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="px-3.5 py-1.5 rounded-lg border border-red-300 dark:border-red-800 text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 text-xs font-medium whitespace-nowrap shrink-0"
              >
                Disable 2FA
              </button>
            </form>
          )}
        </div>

        {/* Active Sessions */}
        <div className="mt-5">
          <h4 className="text-sm font-medium text-slate-900 dark:text-slate-100 mb-3">
            Session Management
          </h4>
          <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg">
            {sessions.map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Laptop className="h-4 w-4 text-slate-400 shrink-0" />
                  <div className="min-w-0">
                    <div className="font-medium text-slate-900 dark:text-slate-100 truncate">
                      {s.id} · {s.isCurrent ? 'Current Session' : s.revokedAt ? 'Revoked' : 'Active'}
                    </div>
                    <div className="text-slate-500 dark:text-slate-400 font-mono truncate">
                      {s.ipAddress} · 2FA: {s.twoFactorVerified ? 'Verified' : 'Password Only'}
                    </div>
                  </div>
                </div>
                {!s.isCurrent && !s.revokedAt && (
                  <button
                    type="button"
                    onClick={() => handleRevokeSession(s.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-red-600 whitespace-nowrap shrink-0"
                  >
                    <Trash2 className="h-3 w-3" />
                    Revoke
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
