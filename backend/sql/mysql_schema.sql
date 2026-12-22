-- Meridian Microfinance Loan Management System
-- MySQL 8.0+ InnoDB Schema (UTF8MB4, STRICT_TRANS_TABLES)

CREATE DATABASE IF NOT EXISTS meridian_mlms
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE meridian_mlms;

CREATE TABLE organization_branch (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(24) NOT NULL UNIQUE,
  name VARCHAR(120) NOT NULL,
  region VARCHAR(80) NOT NULL,
  address TEXT NOT NULL,
  cash_drawer_balance DECIMAL(14, 2) NOT NULL DEFAULT 0.00,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE accounts_user (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  password VARCHAR(255) NOT NULL,
  last_login DATETIME(6) NULL,
  is_superuser TINYINT(1) NOT NULL DEFAULT 0,
  email VARCHAR(254) NOT NULL UNIQUE,
  full_name VARCHAR(150) NOT NULL,
  role ENUM(
    'Administrator',
    'Loan Officer',
    'Approving Officer',
    'Field Officer',
    'Cashier / Collection Staff'
  ) NOT NULL,
  branch_id BIGINT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  is_staff TINYINT(1) NOT NULL DEFAULT 0,
  two_factor_enabled TINYINT(1) NOT NULL DEFAULT 0,
  two_factor_required TINYINT(1) NOT NULL DEFAULT 1,
  totp_secret_encrypted TEXT NULL,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  CONSTRAINT fk_user_branch FOREIGN KEY (branch_id) REFERENCES organization_branch(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE members_member (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  member_code VARCHAR(32) NOT NULL UNIQUE,
  full_name VARCHAR(160) NOT NULL,
  national_id_encrypted TEXT NOT NULL,
  national_id_masked VARCHAR(32) NOT NULL,
  phone_encrypted TEXT NOT NULL,
  phone_masked VARCHAR(32) NOT NULL,
  address_encrypted TEXT NOT NULL,
  bank_account_encrypted TEXT NOT NULL,
  email VARCHAR(254) NOT NULL,
  occupation VARCHAR(120) NOT NULL,
  monthly_income DECIMAL(12, 2) NOT NULL,
  branch_id BIGINT NOT NULL,
  assigned_field_officer_id BIGINT NULL,
  kyc_status VARCHAR(24) NOT NULL DEFAULT 'VERIFIED',
  savings_balance DECIMAL(14, 2) NOT NULL DEFAULT 0.00,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  CONSTRAINT fk_member_branch FOREIGN KEY (branch_id) REFERENCES organization_branch(id),
  CONSTRAINT fk_member_fo FOREIGN KEY (assigned_field_officer_id) REFERENCES accounts_user(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE loan_products_loanproduct (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(32) NOT NULL UNIQUE,
  name VARCHAR(120) NOT NULL,
  interest_method VARCHAR(24) NOT NULL DEFAULT 'FLAT',
  interest_rate_pct DECIMAL(6, 2) NOT NULL,
  term_weeks INT NOT NULL,
  min_amount DECIMAL(14, 2) NOT NULL,
  max_amount DECIMAL(14, 2) NOT NULL,
  processing_fee_pct DECIMAL(5, 2) NOT NULL DEFAULT 1.50,
  grace_days INT NOT NULL DEFAULT 3,
  is_active TINYINT(1) NOT NULL DEFAULT 1
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE loan_applications_loanapplication (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  application_number VARCHAR(32) NOT NULL UNIQUE,
  member_id BIGINT NOT NULL,
  product_id BIGINT NOT NULL,
  branch_id BIGINT NOT NULL,
  requested_amount DECIMAL(14, 2) NOT NULL,
  purpose TEXT NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'PENDING_REVIEW',
  risk_grade VARCHAR(16) NOT NULL DEFAULT 'LOW',
  submitted_by_id BIGINT NULL,
  reviewed_by_id BIGINT NULL,
  reviewed_at DATETIME(6) NULL,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  CONSTRAINT fk_app_member FOREIGN KEY (member_id) REFERENCES members_member(id),
  CONSTRAINT fk_app_product FOREIGN KEY (product_id) REFERENCES loan_products_loanproduct(id),
  CONSTRAINT fk_app_branch FOREIGN KEY (branch_id) REFERENCES organization_branch(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE loans_loan (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  loan_number VARCHAR(32) NOT NULL UNIQUE,
  application_id BIGINT UNIQUE NULL,
  member_id BIGINT NOT NULL,
  product_id BIGINT NOT NULL,
  branch_id BIGINT NOT NULL,
  principal_amount DECIMAL(14, 2) NOT NULL,
  interest_rate_pct DECIMAL(6, 2) NOT NULL,
  interest_amount DECIMAL(14, 2) NOT NULL,
  processing_fee DECIMAL(14, 2) NOT NULL,
  total_payable DECIMAL(14, 2) NOT NULL,
  term_weeks INT NOT NULL,
  weekly_installment DECIMAL(14, 2) NOT NULL,
  paid_amount DECIMAL(14, 2) NOT NULL DEFAULT 0.00,
  outstanding_balance DECIMAL(14, 2) NOT NULL,
  status VARCHAR(32) NOT NULL DEFAULT 'READY_FOR_DISBURSEMENT',
  days_past_due INT NOT NULL DEFAULT 0,
  disbursed_at DATETIME(6) NULL,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  CONSTRAINT fk_loan_member FOREIGN KEY (member_id) REFERENCES members_member(id),
  CONSTRAINT fk_loan_product FOREIGN KEY (product_id) REFERENCES loan_products_loanproduct(id),
  CONSTRAINT fk_loan_branch FOREIGN KEY (branch_id) REFERENCES organization_branch(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE repayments_repayment (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  receipt_number VARCHAR(32) NOT NULL UNIQUE,
  loan_id BIGINT NOT NULL,
  member_id BIGINT NOT NULL,
  branch_id BIGINT NOT NULL,
  amount DECIMAL(14, 2) NOT NULL,
  principal_component DECIMAL(14, 2) NOT NULL,
  interest_component DECIMAL(14, 2) NOT NULL,
  payment_channel VARCHAR(32) NOT NULL,
  collected_by_id BIGINT NULL,
  collected_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  CONSTRAINT fk_rep_loan FOREIGN KEY (loan_id) REFERENCES loans_loan(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE audit_logs_auditlog (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  actor_id BIGINT NULL,
  actor_email VARCHAR(254) NOT NULL,
  actor_role VARCHAR(48) NOT NULL,
  action VARCHAR(64) NOT NULL,
  entity_type VARCHAR(48) NOT NULL,
  entity_id VARCHAR(64) NOT NULL,
  ip_address VARCHAR(45) NOT NULL,
  metadata_json JSON NOT NULL,
  prev_hash CHAR(64) NOT NULL,
  integrity_hash CHAR(64) NOT NULL,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  INDEX idx_audit_action_created (action, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
