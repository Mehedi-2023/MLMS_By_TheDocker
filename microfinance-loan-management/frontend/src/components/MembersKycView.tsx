import React, { useEffect, useState } from 'react';
import { Lock, Plus, Search, X } from 'lucide-react';
import { apiRequest } from '../services/apiClient';
import type { Branch, MemberRecord, UserProfile } from '../types';

interface MembersKycViewProps {
  user: UserProfile;
  branches: Branch[];
  onPortfolioChanged: () => void;
}

export const MembersKycView: React.FC<MembersKycViewProps> = ({
  user,
  branches,
  onPortfolioChanged,
}) => {
  const [members, setMembers] = useState<MemberRecord[]>([]);
  const [search, setSearch] = useState('');
  const [showCreate, setShowCreate] = useState(false);

  const [fullName, setFullName] = useState('');
  const [nationalId, setNationalId] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [bankAccount, setBankAccount] = useState('');
  const [email, setEmail] = useState('');
  const [occupation, setOccupation] = useState('');
  const [monthlyIncome, setMonthlyIncome] = useState('22000');
  const [savingsBalance, setSavingsBalance] = useState('2500');
  const [branchId, setBranchId] = useState<number>(user.branchId || branches[0]?.id || 1);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const canOnboard = ['Administrator', 'Loan Officer', 'Field Officer'].includes(user.role);

  const loadMembers = async () => {
    const res = await apiRequest<{ members: MemberRecord[] }>('/members');
    setMembers(res.members);
  };

  useEffect(() => {
    loadMembers();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      await apiRequest('/members', {
        method: 'POST',
        body: JSON.stringify({
          fullName,
          nationalId,
          phone,
          address,
          bankAccount,
          email,
          occupation,
          monthlyIncome: Number(monthlyIncome),
          savingsBalance: Number(savingsBalance),
          branchId,
        }),
      });
      setShowCreate(false);
      setFullName('');
      setNationalId('');
      setPhone('');
      setAddress('');
      setBankAccount('');
      setEmail('');
      setOccupation('');
      await loadMembers();
      onPortfolioChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to onboard member.');
    } finally {
      setSaving(false);
    }
  };

  const filtered = members.filter(
    (m) =>
      m.fullName.toLowerCase().includes(search.toLowerCase()) ||
      m.memberCode.toLowerCase().includes(search.toLowerCase()) ||
      m.occupation.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-100">
            Client Portfolio &amp; Encrypted KYC Registry
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 flex items-center gap-1.5">
            <Lock className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" />
            National ID, phone, address, and bank account fields are encrypted at rest with
            AES-256-GCM
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="relative w-64">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search members..."
              className="w-full pl-8 pr-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs"
            />
          </div>
          {canOnboard && (
            <button
              type="button"
              onClick={() => setShowCreate(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-medium whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              Onboard Member
            </button>
          )}
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4 font-medium">Member</th>
                <th className="py-3 px-4 font-medium">KYC Identity (AES-256)</th>
                <th className="py-3 px-4 font-medium">Branch &amp; Trade</th>
                <th className="py-3 px-4 font-medium text-right">Monthly Income</th>
                <th className="py-3 px-4 font-medium text-right">Savings</th>
                <th className="py-3 px-4 font-medium text-right">Loan Exposure</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.map((m) => (
                <tr key={m.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                  <td className="py-3 px-4">
                    <div className="font-medium text-slate-900 dark:text-slate-100">
                      {m.fullName}
                    </div>
                    <div className="text-xs font-mono text-slate-500">
                      {m.memberCode} · {m.email}
                    </div>
                  </td>
                  <td className="py-3 px-4 text-xs">
                    <div className="font-mono text-slate-800 dark:text-slate-200">
                      {m.nationalId} · {m.phone}
                    </div>
                    <div className="text-slate-500 truncate max-w-xs">
                      {m.address} · {m.kycStatus}
                    </div>
                  </td>
                  <td className="py-3 px-4 text-xs">
                    <div className="text-slate-900 dark:text-slate-100">{m.occupation}</div>
                    <div className="text-slate-500">{m.branchName}</div>
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums">
                    ${m.monthlyIncome.toLocaleString()}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                    ${m.savingsBalance.toLocaleString()}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums font-medium">
                    ${m.totalOutstanding.toLocaleString()} ({m.activeLoansCount})
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                Onboard Microfinance Member
              </h3>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {error && (
              <div className="mt-4 border border-red-200 bg-red-50 text-red-700 text-xs px-3 py-2 rounded-lg">
                {error}
              </div>
            )}

            <form onSubmit={handleCreate} className="mt-4 space-y-3.5 text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium mb-1">Full Name</label>
                  <input
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Email</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium mb-1">National ID (Encrypted)</label>
                  <input
                    required
                    value={nationalId}
                    onChange={(e) => setNationalId(e.target.value)}
                    placeholder="NID-9901234"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Phone (Encrypted)</label>
                  <input
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+1-555-0199"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium mb-1">Address (Encrypted)</label>
                  <input
                    required
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Bank Account (Encrypted)</label>
                  <input
                    required
                    value={bankAccount}
                    onChange={(e) => setBankAccount(e.target.value)}
                    placeholder="ACCT-1029-4411"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className="block text-xs font-medium mb-1">Occupation / Trade</label>
                  <input
                    required
                    value={occupation}
                    onChange={(e) => setOccupation(e.target.value)}
                    placeholder="Retail Grocery"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Monthly Income</label>
                  <input
                    type="number"
                    required
                    value={monthlyIncome}
                    onChange={(e) => setMonthlyIncome(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Branch</label>
                  <select
                    value={branchId}
                    onChange={(e) => setBranchId(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  >
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-medium"
                >
                  {saving ? 'Encrypting & Saving...' : 'Save Member Record'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
