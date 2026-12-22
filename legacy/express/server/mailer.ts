import nodemailer from 'nodemailer';
import crypto from 'node:crypto';
import { db } from './db.ts';

export interface AlertDispatchInput {
  ruleCode: string;
  recipientEmail: string;
  subject: string;
  body: string;
  triggeredBy?: number | null;
}

export function isSmtpConfigured(): boolean {
  return Boolean(
    process.env.SMTP_HOST?.trim() &&
      process.env.SMTP_USER?.trim() &&
      process.env.SMTP_PASS?.trim()
  );
}

export async function dispatchEmailAlert(input: AlertDispatchInput): Promise<{
  alertCode: string;
  deliveryStatus: string;
}> {
  const rule = db
    .prepare('SELECT is_enabled FROM alert_rules WHERE rule_code = ?')
    .get(input.ruleCode) as { is_enabled: number } | undefined;

  if (rule && rule.is_enabled === 0) {
    return { alertCode: '', deliveryStatus: 'SUPPRESSED_RULE_DISABLED' };
  }

  const alertCode = `ALT-${Date.now().toString(36).toUpperCase()}-${crypto
    .randomBytes(2)
    .toString('hex')
    .toUpperCase()}`;

  let deliveryStatus = 'QUEUED_AUDIT_LOG';
  let providerMessageId: string | null = null;

  if (isSmtpConfigured()) {
    try {
      const transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT || 587),
        secure: Number(process.env.SMTP_PORT || 587) === 465,
        auth: {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASS,
        },
      });

      const info = await transporter.sendMail({
        from: process.env.SMTP_FROM || process.env.SMTP_USER,
        to: input.recipientEmail,
        subject: input.subject,
        text: input.body,
      });

      deliveryStatus = 'DISPATCHED_SMTP';
      providerMessageId = info.messageId || null;
    } catch (err) {
      deliveryStatus = `SMTP_ERROR_LOGGED`;
      providerMessageId = err instanceof Error ? err.message.slice(0, 120) : 'smtp_error';
    }
  }

  db.prepare(
    `INSERT INTO email_alerts (
      alert_code, rule_code, recipient_email, subject, body,
      delivery_status, provider_message_id, triggered_by, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    alertCode,
    input.ruleCode,
    input.recipientEmail,
    input.subject,
    input.body,
    deliveryStatus,
    providerMessageId,
    input.triggeredBy ?? null,
    new Date().toISOString()
  );

  return { alertCode, deliveryStatus };
}
