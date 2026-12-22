import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, KeyRound, Lock, ShieldCheck, UserPlus } from 'lucide-react';
import vaultEditorialImage from '../../../src/assets/images/microfinance_vault_editorial_1796878788347.jpg';
import { apiRequest, setAuthToken } from '../services/apiClient';
import type { AuthStatusResponse, UserProfile, UserRole } from '../types';

interface AuthPortalProps {
  status: AuthStatusResponse;
  initialMode?: 'bootstrap' | 'login' | 'register';
  onCancel?: () => void;
  onAuthenticated: (user: UserProfile, token: string) => void;
  onRefreshStatus: () => Promise<void>;
}

const SELF_REG_ROLES: Array<{ role: UserRole; summary: string }> = [
  {
    role: 'Borrower / Client',
    summary: 'Apply for microfinance loans online, calculate schedules, and track approval status.',
  },
  {
    role: 'Loan Officer',
    summary: 'Member onboarding, encrypted KYC verification, and loan application origination.',
  },
  {
    role: 'Approving Officer',
    summary: 'Credit committee review, risk grading, and loan approval authorization.',
  },
  {
    role: 'Field Officer',
    summary: 'Field collection sheets, consumer repayment entry, and delinquency follow-up.',
  },
  {
    role: 'Cashier / Collection Staff',
    summary: 'Cash/bank loan disbursement, teller receipting, and branch drawer reconciliation.',
  },
];

export const AuthPortal: React.FC<AuthPortalProps> = ({
  status,
  initialMode,
  onCancel,
  onAuthenticated,
  onRefreshStatus,
}) => {
  const [mode, setMode] = useState<'bootstrap' | 'login' | 'register'>(
    initialMode || (status.hasAdmin ? 'login' : 'bootstrap')
  );

  useEffect(() => {
    if (initialMode) {
      setMode(initialMode);
    }
  }, [initialMode]);

  // Shared form fields
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passcode, setPasscode] = useState('');
  const [branchId, setBranchId] = useState<number>(status.branches[0]?.id || 1);
  const [role, setRole] = useState<UserRole>('Borrower / Client');
  const [seedDemoData, setSeedDemoData] = useState(true);

  // 2FA Challenge state
  const [challengeToken, setChallengeToken] = useState<string | null>(null);
  const [challengeEmail, setChallengeEmail] = useState('');
  const [totpCode, setTotpCode] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleBootstrap = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await apiRequest<{ token: string; user: UserProfile }>('/auth/bootstrap', {
        method: 'POST',
        body: JSON.stringify({
          fullName,
          email,
          password,
          branchId,
          passcode,
          seedDemoData,
        }),
      });
      setAuthToken(res.token);
      await onRefreshStatus();
      onAuthenticated(res.user, res.token);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Initialization failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await apiRequest<{ token: string; user: UserProfile }>('/auth/register', {
        method: 'POST',
        body: JSON.stringify({ fullName, email, password, role, branchId }),
      });
      setAuthToken(res.token);
      onAuthenticated(res.user, res.token);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await apiRequest<{
        requires2fa: boolean;
        challengeToken?: string;
        email?: string;
        token?: string;
        user?: UserProfile;
      }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });

      if (res.requires2fa && res.challengeToken) {
        setChallengeToken(res.challengeToken);
        setChallengeEmail(res.email || email);
        setTotpCode('');
      } else if (res.token && res.user) {
        setAuthToken(res.token);
        onAuthenticated(res.user, res.token);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerify2fa = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!challengeToken) return;
    setError(null);
    setLoading(true);
    try {
      const res = await apiRequest<{ token: string; user: UserProfile }>('/auth/2fa/challenge', {
        method: 'POST',
        body: JSON.stringify({ challengeToken, code: totpCode }),
      });
      setAuthToken(res.token);
      onAuthenticated(res.user, res.token);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-slate-50 dark:bg-slate-950">
      {/* Left Architectural Panel */}
      <div className="relative lg:col-span-5 min-h-[280px] lg:min-h-screen overflow-hidden bg-slate-900">
        <img
          src={vaultEditorialImage}
          alt="Meridian Microfinance Cooperative Atrium"
          referrerPolicy="no-referrer"
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/55 to-slate-950/30" />
        <div className="relative z-10 flex h-full flex-col justify-between p-8 lg:p-12 text-white">
          <div>
            {onCancel && (
              <button
                type="button"
                onClick={onCancel}
                className="mb-6 inline-flex items-center gap-2 text-xs font-medium text-slate-200 hover:text-white transition-colors"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to Meridian Website
              </button>
            )}
            <p className="text-xs font-medium tracking-wider text-teal-300">
              Meridian Microfinance Core
            </p>
            <h1 className="mt-3 text-3xl lg:text-4xl font-semibold tracking-tight leading-tight text-balance">
              Portfolio Stewardship, Field Collections, and Regulatory Auditability.
            </h1>
          </div>

          <div className="space-y-4 border-t border-white/15 pt-6 text-sm text-slate-200">
            <div className="flex items-start gap-3">
              <ShieldCheck className="h-4 w-4 text-teal-300 shrink-0 mt-0.5" />
              <p>
                Five-role server-enforced access control with scrypt password hashing and RFC 6238
                TOTP two-factor authentication.
              </p>
            </div>
            <div className="flex items-start gap-3">
              <Lock className="h-4 w-4 text-teal-300 shrink-0 mt-0.5" />
              <p>
                AES-256-GCM encrypted borrower KYC storage paired with tamper-evident SHA-256 audit
                log chaining.
              </p>
            </div>
            <p className="text-xs text-slate-300 pt-1">
              React + Node.js Gateway · Django 5.1 &amp; MySQL 8+ Reference Architecture
            </p>
          </div>
        </div>
      </div>

      {/* Right Authentication Workspace */}
      <div className="lg:col-span-7 flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-lg">
          {challengeToken ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8">
              <div className="flex items-center gap-3 text-teal-700 dark:text-teal-400">
                <KeyRound className="h-5 w-5" />
                <span className="text-sm font-medium">Two-Factor Verification</span>
              </div>
              <h2 className="mt-2 text-2xl font-semibold text-slate-900 dark:text-slate-100">
                Enter Authenticator Code
              </h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                Provide the 6-digit TOTP code for <span className="font-medium">{challengeEmail}</span>{' '}
                or enter a single-use recovery code.
              </p>

              {error && (
                <div className="mt-4 border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 text-sm px-4 py-3 rounded-lg">
                  {error}
                </div>
              )}

              <form onSubmit={handleVerify2fa} className="mt-6 space-y-5">
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    6-Digit TOTP or Recovery Code
                  </label>
                  <input
                    type="text"
                    required
                    value={totpCode}
                    onChange={(e) => setTotpCode(e.target.value)}
                    placeholder="123456 or A1B2-C3D4"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono text-base tracking-widest focus:outline-none focus:ring-2 focus:ring-teal-600"
                    autoFocus
                  />
                </div>

                <div className="flex items-center justify-between gap-4">
                  <button
                    type="button"
                    onClick={() => {
                      setChallengeToken(null);
                      setError(null);
                    }}
                    className="px-4 py-2.5 text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white whitespace-nowrap shrink-0"
                  >
                    Back to Sign In
                  </button>
                  <button
                    type="submit"
                    disabled={loading}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-sm font-medium transition-colors disabled:opacity-60 whitespace-nowrap shrink-0"
                  >
                    {loading ? 'Verifying...' : 'Verify & Open Workspace'}
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </form>
            </div>
          ) : (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8">
              <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-slate-200 dark:border-slate-800">
                <div>
                  <h2 className="text-2xl font-semibold text-slate-900 dark:text-slate-100">
                    {mode === 'bootstrap'
                      ? 'Initialize System Administrator'
                      : mode === 'register'
                        ? 'Create Account'
                        : 'Account Sign In'}
                  </h2>
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                    {mode === 'bootstrap'
                      ? 'First-run setup: claim the primary Administrator account to unlock workspace governance.'
                      : mode === 'register'
                        ? 'Register as a Borrower to apply for a loan, or select an assigned operational staff role.'
                        : 'Sign in with your registered email, password, and two-factor token.'}
                  </p>
                </div>

                <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
                  {!status.hasAdmin && (
                    <button
                      type="button"
                      onClick={() => {
                        setMode('bootstrap');
                        setError(null);
                      }}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                        mode === 'bootstrap'
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                      }`}
                    >
                      Admin Setup
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setMode('login');
                      setError(null);
                    }}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      mode === 'login'
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                    }`}
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('register');
                      setError(null);
                    }}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      mode === 'register'
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                    }`}
                  >
                    Register
                  </button>
                </div>
              </div>

              {error && (
                <div className="mt-5 border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 text-sm px-4 py-3 rounded-lg">
                  {error}
                </div>
              )}

              {mode === 'bootstrap' && (
                <form onSubmit={handleBootstrap} className="mt-6 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                        Administrator Full Name
                      </label>
                      <input
                        type="text"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="e.g. Elena Vance"
                        className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                        Work Email
                      </label>
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="admin@meridian.org"
                        className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                        Password (min 8 chars)
                      </label>
                      <input
                        type="password"
                        required
                        minLength={8}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Create strong password"
                        className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                        Primary Branch
                      </label>
                      <select
                        value={branchId}
                        onChange={(e) => setBranchId(Number(e.target.value))}
                        className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
                      >
                        {status.branches.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.name} ({b.code})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {status.envPasscodeConfigured && (
                    <div>
                      <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                        Server Setup Passcode
                      </label>
                      <input
                        type="password"
                        required
                        value={passcode}
                        onChange={(e) => setPasscode(e.target.value)}
                        placeholder="ADMIN_BOOTSTRAP_PASSCODE"
                        className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
                      />
                    </div>
                  )}

                  <label className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-slate-300 pt-1 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={seedDemoData}
                      onChange={(e) => setSeedDemoData(e.target.checked)}
                      className="mt-0.5 h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                    />
                    <span>
                      Populate sample microfinance portfolio (3 branches, 4 loan products, 8 encrypted
                      borrowers, active &amp; overdue loans, and repayment history)
                    </span>
                  </label>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-sm font-medium transition-colors disabled:opacity-60 whitespace-nowrap"
                  >
                    {loading ? 'Initializing System...' : 'Claim Administrator & Launch Workspace'}
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </form>
              )}

              {mode === 'login' && (
                <form onSubmit={handleLogin} className="mt-6 space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Work Email
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="officer@meridian.org"
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Password
                    </label>
                    <input
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-sm font-medium transition-colors disabled:opacity-60 whitespace-nowrap"
                  >
                    {loading ? 'Authenticating...' : 'Sign In'}
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </form>
              )}

              {mode === 'register' && (
                <form onSubmit={handleRegister} className="mt-6 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                        Full Name
                      </label>
                      <input
                        type="text"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Staff full name"
                        className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                        Work Email
                      </label>
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="staff@meridian.org"
                        className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                        Password (min 8 chars)
                      </label>
                      <input
                        type="password"
                        required
                        minLength={8}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Strong password"
                        className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                        Assigned Branch
                      </label>
                      <select
                        value={branchId}
                        onChange={(e) => setBranchId(Number(e.target.value))}
                        className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
                      >
                        {status.branches.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      Assigned Operational Role
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {SELF_REG_ROLES.map((item) => (
                        <button
                          key={item.role}
                          type="button"
                          onClick={() => setRole(item.role)}
                          className={`text-left p-3 rounded-lg border transition-colors ${
                            role === item.role
                              ? 'border-teal-700 bg-teal-50/70 dark:bg-teal-950/40 dark:border-teal-500'
                              : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                          }`}
                        >
                          <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                            {item.role}
                          </div>
                          <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 leading-snug">
                            {item.summary}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-sm font-medium transition-colors disabled:opacity-60 whitespace-nowrap"
                  >
                    <UserPlus className="h-4 w-4" />
                    {loading ? 'Creating Account...' : `Register as ${role}`}
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
