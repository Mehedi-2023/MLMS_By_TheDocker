import { useState } from 'react';
import { UserPlus } from 'lucide-react';
import { Button, Select, TextInput } from '@/components/form';
import { Notice, type Feedback } from '@/components/Notice';
import { DataTable, Panel } from '@/components/table';
import { isStaff } from '@/lib/access';
import { errorMessage } from '@/lib/apiClient';
import { useDebounced } from '@/lib/useDebounced';
import { usePagedList } from '@/lib/usePagedList';
import { STAFF_ROLES, type Branch, type StaffRole, type UserProfile } from '@/types';
import { usersApi } from './api';
import { StaffUserForm } from './StaffUserForm';

interface UserManagementViewProps {
  currentUser: UserProfile;
  branches: Branch[];
}

export function UserManagementView({ currentUser, branches }: UserManagementViewProps) {
  const [search, setSearch] = useState('');
  const users = usePagedList<UserProfile>('/auth/users/', { search: useDebounced(search) });
  const [showCreate, setShowCreate] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);

  const run = async (action: () => Promise<unknown>, done: string) => {
    setBusy(true);
    setFeedback(null);
    try {
      await action();
      setFeedback({ type: 'ok', text: done });
    } catch (err) {
      setFeedback({ type: 'err', text: errorMessage(err) });
    } finally {
      setBusy(false);
      users.reload();
    }
  };

  const resetTwoFactor = (target: UserProfile) => {
    if (window.confirm(`Reset two-factor authentication for ${target.full_name}? They will be signed out.`)) {
      void run(() => usersApi.resetTwoFactor(target.id), `${target.full_name} must set up 2FA again at next sign-in.`);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-100">User Management</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Changing a role or suspending an account signs that person out everywhere
          </p>
        </div>
        <div className="flex items-center gap-3">
          <TextInput
            type="search"
            aria-label="Search users"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name or email..."
            className="!w-56"
          />
          <Button onClick={() => setShowCreate(true)}>
            <UserPlus className="h-3.5 w-3.5" />
            Create Staff User
          </Button>
        </div>
      </div>

      {feedback && <Notice type={feedback.type}>{feedback.text}</Notice>}

      <Panel>
        <DataTable
          list={users}
          empty="No users found."
          columns={[
            { label: 'User' },
            { label: 'Role' },
            { label: 'Branch' },
            { label: 'Two-Factor' },
            { label: 'Account Status' },
          ]}
          row={(u) => {
            const isSelf = u.id === currentUser.id;
            return (
              <tr key={u.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                <td className="py-3 px-4">
                  <div className="font-medium text-slate-900 dark:text-slate-100">{u.full_name}</div>
                  <div className="text-xs font-mono text-slate-500">{u.email}</div>
                </td>
                <td className="py-3 px-4 text-xs">
                  {isStaff(u) ? (
                    <Select
                      aria-label={`Role of ${u.full_name}`}
                      value={u.role}
                      disabled={isSelf || busy}
                      onChange={(e) =>
                        run(
                          () => usersApi.update(u.id, { role: e.target.value as StaffRole }),
                          `${u.full_name} is now ${e.target.value}.`
                        )
                      }
                      className="!w-52 !text-xs"
                    >
                      {STAFF_ROLES.map((r) => (
                        <option key={r}>{r}</option>
                      ))}
                    </Select>
                  ) : (
                    u.role
                  )}
                </td>
                <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300">{u.branch_name || 'Unassigned'}</td>
                <td className="py-3 px-4 text-xs">
                  <div
                    className={`font-medium ${
                      u.two_factor_enabled
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : u.two_factor_required
                          ? 'text-amber-600'
                          : 'text-slate-500'
                    }`}
                  >
                    {u.two_factor_enabled ? 'Active' : u.two_factor_required ? 'Pending setup' : 'Optional'}
                  </div>
                  {u.two_factor_enabled && !isSelf && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => resetTwoFactor(u)}
                      className="text-slate-500 underline hover:text-red-600"
                    >
                      Reset
                    </button>
                  )}
                </td>
                <td className="py-3 px-4 text-xs">
                  <button
                    type="button"
                    disabled={isSelf || busy}
                    title={u.is_active ? 'Suspend account' : 'Reactivate account'}
                    onClick={() =>
                      run(
                        () => usersApi.update(u.id, { is_active: !u.is_active }),
                        `${u.full_name} is now ${u.is_active ? 'suspended' : 'active'}.`
                      )
                    }
                    className={`px-3 py-1 rounded border text-xs font-medium disabled:opacity-50 whitespace-nowrap ${
                      u.is_active
                        ? 'border-emerald-200 text-emerald-700 dark:border-emerald-900 dark:text-emerald-400'
                        : 'border-red-200 text-red-600 dark:border-red-900'
                    }`}
                  >
                    {u.is_active ? 'Active' : 'Suspended'}
                  </button>
                </td>
              </tr>
            );
          }}
        />
      </Panel>

      {showCreate && (
        <StaffUserForm
          branches={branches}
          onClose={() => setShowCreate(false)}
          onCreated={(created) => {
            setShowCreate(false);
            setFeedback({ type: 'ok', text: `Created ${created.email} as ${created.role}.` });
            users.reload();
          }}
        />
      )}
    </div>
  );
}
