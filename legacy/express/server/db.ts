import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';

export const ROLES = [
  'Administrator',
  'Loan Officer',
  'Approving Officer',
  'Field Officer',
  'Cashier / Collection Staff',
] as const;

export const ALL_ACCOUNT_ROLES = [...ROLES, 'Borrower / Client'] as const;

export type StaffRole = (typeof ROLES)[number];
export type UserRole = (typeof ALL_ACCOUNT_ROLES)[number];

const DATA_DIR = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DB_PATH = path.join(DATA_DIR, 'mlms.db');

export const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

export function initializeSchema(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS branches (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      region TEXT NOT NULL,
      address TEXT NOT NULL,
      cash_drawer_balance REAL NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL,
      branch_id INTEGER REFERENCES branches(id),
      is_active INTEGER NOT NULL DEFAULT 1,
      two_factor_enabled INTEGER NOT NULL DEFAULT 0,
      two_factor_required INTEGER NOT NULL DEFAULT 1,
      totp_secret_enc TEXT,
      pending_totp_secret_enc TEXT,
      backup_codes_json TEXT,
      failed_login_attempts INTEGER NOT NULL DEFAULT 0,
      locked_until TEXT,
      last_login_at TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token_hash TEXT NOT NULL UNIQUE,
      ip_address TEXT NOT NULL,
      user_agent TEXT NOT NULL,
      two_factor_verified INTEGER NOT NULL DEFAULT 0,
      expires_at TEXT NOT NULL,
      last_seen_at TEXT NOT NULL,
      revoked_at TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS two_factor_challenges (
      id TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token_hash TEXT NOT NULL UNIQUE,
      ip_address TEXT NOT NULL,
      user_agent TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      used_at TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS loan_products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      interest_method TEXT NOT NULL DEFAULT 'FLAT',
      interest_rate_pct REAL NOT NULL,
      term_weeks INTEGER NOT NULL,
      min_amount REAL NOT NULL,
      max_amount REAL NOT NULL,
      processing_fee_pct REAL NOT NULL DEFAULT 1.5,
      grace_days INTEGER NOT NULL DEFAULT 3,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS members (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      member_code TEXT NOT NULL UNIQUE,
      full_name TEXT NOT NULL,
      national_id_enc TEXT NOT NULL,
      national_id_masked TEXT NOT NULL,
      phone_enc TEXT NOT NULL,
      phone_masked TEXT NOT NULL,
      address_enc TEXT NOT NULL,
      bank_account_enc TEXT NOT NULL,
      email TEXT NOT NULL,
      occupation TEXT NOT NULL,
      monthly_income REAL NOT NULL,
      branch_id INTEGER NOT NULL REFERENCES branches(id),
      assigned_field_officer_id INTEGER REFERENCES users(id),
      kyc_status TEXT NOT NULL DEFAULT 'VERIFIED',
      savings_balance REAL NOT NULL DEFAULT 0,
      created_by INTEGER REFERENCES users(id),
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS loan_applications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      application_number TEXT NOT NULL UNIQUE,
      member_id INTEGER NOT NULL REFERENCES members(id),
      product_id INTEGER NOT NULL REFERENCES loan_products(id),
      branch_id INTEGER NOT NULL REFERENCES branches(id),
      requested_amount REAL NOT NULL,
      purpose TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'PENDING_REVIEW',
      risk_grade TEXT NOT NULL DEFAULT 'LOW',
      submitted_by INTEGER REFERENCES users(id),
      reviewed_by INTEGER REFERENCES users(id),
      review_notes TEXT,
      reviewed_at TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS loans (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      loan_number TEXT NOT NULL UNIQUE,
      application_id INTEGER UNIQUE REFERENCES loan_applications(id),
      member_id INTEGER NOT NULL REFERENCES members(id),
      product_id INTEGER NOT NULL REFERENCES loan_products(id),
      branch_id INTEGER NOT NULL REFERENCES branches(id),
      field_officer_id INTEGER REFERENCES users(id),
      principal_amount REAL NOT NULL,
      interest_rate_pct REAL NOT NULL,
      interest_amount REAL NOT NULL,
      processing_fee REAL NOT NULL,
      total_payable REAL NOT NULL,
      term_weeks INTEGER NOT NULL,
      weekly_installment REAL NOT NULL,
      paid_amount REAL NOT NULL DEFAULT 0,
      outstanding_balance REAL NOT NULL,
      status TEXT NOT NULL DEFAULT 'READY_FOR_DISBURSEMENT',
      days_past_due INTEGER NOT NULL DEFAULT 0,
      disbursed_by INTEGER REFERENCES users(id),
      disbursed_at TEXT,
      next_due_date TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS loan_schedules (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      loan_id INTEGER NOT NULL REFERENCES loans(id) ON DELETE CASCADE,
      installment_no INTEGER NOT NULL,
      due_date TEXT NOT NULL,
      principal_due REAL NOT NULL,
      interest_due REAL NOT NULL,
      total_due REAL NOT NULL,
      paid_amount REAL NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'PENDING'
    );

    CREATE TABLE IF NOT EXISTS repayments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      receipt_number TEXT NOT NULL UNIQUE,
      loan_id INTEGER NOT NULL REFERENCES loans(id),
      member_id INTEGER NOT NULL REFERENCES members(id),
      branch_id INTEGER NOT NULL REFERENCES branches(id),
      amount REAL NOT NULL,
      principal_component REAL NOT NULL,
      interest_component REAL NOT NULL,
      payment_channel TEXT NOT NULL,
      collected_by INTEGER REFERENCES users(id),
      notes TEXT,
      collected_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS ledger_entries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      entry_code TEXT NOT NULL UNIQUE,
      branch_id INTEGER NOT NULL REFERENCES branches(id),
      account_type TEXT NOT NULL,
      direction TEXT NOT NULL,
      amount REAL NOT NULL,
      reference_type TEXT NOT NULL,
      reference_id TEXT NOT NULL,
      description TEXT NOT NULL,
      created_by INTEGER REFERENCES users(id),
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS alert_rules (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      rule_code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      trigger_event TEXT NOT NULL,
      recipient_role TEXT NOT NULL,
      threshold_value REAL NOT NULL DEFAULT 0,
      is_enabled INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS email_alerts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      alert_code TEXT NOT NULL UNIQUE,
      rule_code TEXT NOT NULL,
      recipient_email TEXT NOT NULL,
      subject TEXT NOT NULL,
      body TEXT NOT NULL,
      delivery_status TEXT NOT NULL,
      provider_message_id TEXT,
      triggered_by INTEGER REFERENCES users(id),
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      actor_id INTEGER,
      actor_email TEXT NOT NULL,
      actor_role TEXT NOT NULL,
      action TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT NOT NULL,
      ip_address TEXT NOT NULL,
      metadata_json TEXT NOT NULL,
      prev_hash TEXT NOT NULL,
      integrity_hash TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `);
}

initializeSchema();
