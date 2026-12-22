import React, { useEffect, useState } from 'react';
import { Mail, Send } from 'lucide-react';
import { apiRequest } from '../services/apiClient';
import type { UserProfile } from '../types';

interface AlertRule {
  id: number;
  rule_code: string;
  name: string;
  trigger_event: string;
  recipient_role: string;
  threshold_value: number;
  is_enabled: number;
}

interface EmailAlertLog {
  id: number;
  alert_code: string;
  rule_code: string;
  recipient_email: string;
  subject: string;
  body: string;
  delivery_status: string;
  created_at: string;
}

export const EmailAlertsView: React.FC<{ user: UserProfile }> = ({ user }) => {
  const [smtpConfigured, setSmtpConfigured] = useState(false);
  const [rules, setRules] = useState<AlertRule[]>([]);
  const [alerts, setAlerts] = useState<EmailAlertLog[]>([]);
  const [scanning, setScanning] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadAlerts = async () => {
    const res = await apiRequest<{
      smtpConfigured: boolean;
      rules: AlertRule[];
      alerts: EmailAlertLog[];
    }>('/alerts');
    setSmtpConfigured(res.smtpConfigured);
    setRules(res.rules);
    setAlerts(res.alerts);
  };

  useEffect(() => {
    loadAlerts();
  }, []);

  const handleToggleRule = async (rule: AlertRule) => {
    if (user.role !== 'Administrator') return;
    await apiRequest(`/alerts/rules/${rule.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ isEnabled: rule.is_enabled === 0 }),
    });
    await loadAlerts();
  };

  const handleRunOverdueScan = async () => {
    setScanning(true);
    setFeedback(null);
    try {
      const res = await apiRequest<{ scanned: number; dispatched: Array<any> }>(
        '/alerts/run-overdue-scan',
        { method: 'POST' }
      );
      setFeedback(
        `Scanned ${res.scanned} overdue loan accounts and generated ${res.dispatched.length} automated email reminders.`
      );
      await loadAlerts();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Scan failed.');
    } finally {
      setScanning(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-100">
            Automated Email Alerts &amp; Reminder Engine
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Transport:{' '}
            {smtpConfigured
              ? 'Live SMTP Relay Configured'
              : 'Persistent Audit Queue (set SMTP_HOST/USER/PASS in Secrets for live mail relay)'}
          </p>
        </div>

        <button
          type="button"
          onClick={handleRunOverdueScan}
          disabled={scanning}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-medium whitespace-nowrap shrink-0"
        >
          <Send className="h-3.5 w-3.5" />
          {scanning ? 'Dispatching...' : 'Run Overdue Reminder Scan'}
        </button>
      </div>

      {feedback && (
        <div className="rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300 text-xs px-4 py-3">
          {feedback}
        </div>
      )}

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Configured Automated Trigger Rules
          </h2>
        </div>
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {rules.map((r) => (
            <div key={r.id} className="px-6 py-3.5 flex items-center justify-between gap-4 text-sm">
              <div>
                <div className="font-medium text-slate-900 dark:text-slate-100">{r.name}</div>
                <div className="text-xs text-slate-500 font-mono">
                  {r.rule_code} · Target: {r.recipient_role} · Threshold: {r.threshold_value}
                </div>
              </div>
              <button
                type="button"
                disabled={user.role !== 'Administrator'}
                onClick={() => handleToggleRule(r)}
                className={`px-3 py-1 rounded text-xs font-medium whitespace-nowrap shrink-0 ${
                  r.is_enabled === 1
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-900'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-500 border border-slate-200 dark:border-slate-700'
                }`}
              >
                {r.is_enabled === 1 ? 'Enabled' : 'Paused'}
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Dispatched &amp; Queued Email Log
          </h2>
        </div>
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {alerts.length === 0 ? (
            <div className="p-6 text-xs text-slate-500">
              No alerts dispatched yet. Click &quot;Run Overdue Reminder Scan&quot; or approve/disburse
              a loan to trigger automated notices.
            </div>
          ) : (
            alerts.map((a) => (
              <div key={a.id} className="px-6 py-3.5 text-xs space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-medium text-slate-900 dark:text-slate-100 flex items-center gap-2">
                    <Mail className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" />
                    {a.subject}
                  </div>
                  <span className="font-mono text-slate-500">
                    {a.alert_code} · {a.delivery_status} ·{' '}
                    {new Date(a.created_at).toLocaleString()}
                  </span>
                </div>
                <div className="text-slate-500">To: {a.recipient_email}</div>
                <div className="text-slate-600 dark:text-slate-300">{a.body}</div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
