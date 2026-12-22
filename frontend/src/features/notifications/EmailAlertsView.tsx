import { useState } from 'react';
import { Mail, Send } from 'lucide-react';
import { Button } from '@/components/form';
import { Notice, type Feedback } from '@/components/Notice';
import { Pager, Panel } from '@/components/table';
import { can } from '@/lib/access';
import { api, errorMessage } from '@/lib/apiClient';
import { formatDateTime } from '@/lib/format';
import { usePagedList } from '@/lib/usePagedList';
import type { UserProfile } from '@/types';

interface AlertRule {
  id: number;
  rule_code: string;
  name: string;
  recipient_role: string;
  threshold_value: string;
  is_enabled: boolean;
}

interface EmailAlert {
  id: number;
  alert_code: string;
  recipient_email: string;
  subject: string;
  body: string;
  delivery_status: 'QUEUED' | 'SENT' | 'FAILED';
  created_at: string;
}

export function EmailAlertsView({ user }: { user: UserProfile }) {
  const rules = usePagedList<AlertRule>('/notifications/rules/', {}, 100);
  const [revision, setRevision] = useState(0);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const canManage = can(user, 'alerts.manage');

  const run = async (action: () => Promise<string>) => {
    setBusy(true);
    setFeedback(null);
    try {
      setFeedback({ type: 'ok', text: await action() });
    } catch (err) {
      setFeedback({ type: 'err', text: errorMessage(err) });
    } finally {
      setBusy(false);
    }
  };

  const toggleRule = (rule: AlertRule) =>
    run(async () => {
      await api.patch(`/notifications/rules/${rule.id}/`, { is_enabled: !rule.is_enabled });
      rules.reload();
      return `${rule.name} is now ${rule.is_enabled ? 'paused' : 'enabled'}.`;
    });

  const scanOverdue = () =>
    run(async () => {
      const result = await api.post<{ scanned: number; queued: number }>('/notifications/scan-overdue/');
      setRevision((value) => value + 1);
      return `Checked ${result.scanned} overdue loans and created ${result.queued} reminders. Each loan gets at most one a day.`;
    });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-100">
            Automated Email Alerts &amp; Reminders
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Alerts are emailed as events happen and logged with their delivery status
          </p>
        </div>
        <Button onClick={scanOverdue} disabled={busy}>
          <Send className="h-3.5 w-3.5" />
          Run Overdue Reminder Scan
        </Button>
      </div>

      {feedback && <Notice type={feedback.type}>{feedback.text}</Notice>}
      {rules.error && <Notice type="err">{rules.error}</Notice>}

      <Panel title="Alert Rules">
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {rules.items.map((rule) => (
            <div key={rule.id} className="px-6 py-3.5 flex items-center justify-between gap-4 text-sm">
              <div>
                <div className="font-medium text-slate-900 dark:text-slate-100">{rule.name}</div>
                <div className="text-xs text-slate-500 font-mono">
                  {rule.rule_code} · Target: {rule.recipient_role} · Threshold: {Number(rule.threshold_value)}
                </div>
              </div>
              <button
                type="button"
                disabled={!canManage || busy}
                aria-pressed={rule.is_enabled}
                onClick={() => toggleRule(rule)}
                className={`px-3 py-1 rounded text-xs font-medium whitespace-nowrap shrink-0 border ${
                  rule.is_enabled
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-900'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-500 border-slate-200 dark:border-slate-700'
                }`}
              >
                {rule.is_enabled ? 'Enabled' : 'Paused'}
              </button>
            </div>
          ))}
        </div>
      </Panel>

      {can(user, 'alerts.view') && <AlertLog revision={revision} />}
    </div>
  );
}

function AlertLog({ revision }: { revision: number }) {
  const alerts = usePagedList<EmailAlert>('/notifications/alerts/', {}, 25, revision);
  return (
    <Panel title="Sent Alerts">
      {alerts.error && (
        <div className="p-4">
          <Notice type="err">{alerts.error}</Notice>
        </div>
      )}
      <div className="divide-y divide-slate-100 dark:divide-slate-800">
        {alerts.items.length === 0 && !alerts.error && (
          <div className="p-6 text-xs text-slate-500">{alerts.loading ? 'Loading...' : 'No alerts sent yet.'}</div>
        )}
        {alerts.items.map((alert) => (
          <div key={alert.id} className="px-6 py-3.5 text-xs space-y-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-medium text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <Mail className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" />
                {alert.subject}
              </div>
              <span className={`font-mono ${alert.delivery_status === 'FAILED' ? 'text-red-600' : 'text-slate-500'}`}>
                {alert.alert_code} · {alert.delivery_status} · {formatDateTime(alert.created_at)}
              </span>
            </div>
            <div className="text-slate-500">To: {alert.recipient_email}</div>
            <div className="text-slate-600 dark:text-slate-300">{alert.body}</div>
          </div>
        ))}
      </div>
      <Pager list={alerts} />
    </Panel>
  );
}
