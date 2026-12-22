import { useCallback, useEffect, useState } from 'react';
import { Laptop, Trash2 } from 'lucide-react';
import { Button } from '@/components/form';
import { Notice } from '@/components/Notice';
import { errorMessage } from '@/lib/apiClient';
import { formatDateTime } from '@/lib/format';
import { authApi, type SessionItem } from './api';

export function SessionList() {
  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setSessions((await authApi.sessions()).results);
      setError(null);
    } catch (err) {
      setError(errorMessage(err));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const revoke = async (id: string) => {
    try {
      await authApi.revokeSession(id);
      await load();
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  return (
    <div className="space-y-3">
      <h4 className="text-sm font-medium text-slate-900 dark:text-slate-100">Signed-in Devices</h4>
      {error && <Notice type="err">{error}</Notice>}
      <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg">
        {sessions.map((session) => (
          <div key={session.id} className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs">
            <div className="flex items-center gap-3 min-w-0">
              <Laptop className="h-4 w-4 text-slate-400 shrink-0" />
              <div className="min-w-0">
                <div className="font-medium text-slate-900 dark:text-slate-100 truncate">
                  {session.is_current ? 'This device' : session.user_agent || 'Unknown device'}
                </div>
                <div className="text-slate-500 dark:text-slate-400 truncate">
                  {session.ip_address} · last used {formatDateTime(session.last_seen_at)} ·{' '}
                  {session.two_factor_verified ? '2FA verified' : 'Password only'}
                </div>
              </div>
            </div>
            {!session.is_current && (
              <Button variant="danger" onClick={() => revoke(session.id)} size="sm">
                <Trash2 className="h-3 w-3" />
                Sign out
              </Button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
