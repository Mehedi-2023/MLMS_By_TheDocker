import type { UserProfile, UserRole } from '@/types';

const ADMIN: UserRole = 'Administrator';
const LOAN_OFFICER: UserRole = 'Loan Officer';
const APPROVER: UserRole = 'Approving Officer';
const FIELD_OFFICER: UserRole = 'Field Officer';
const CASHIER: UserRole = 'Cashier / Collection Staff';

/** Only decides which controls to show. The API enforces the same rules on every request. */
const PERMISSIONS = {
  'members.create': [ADMIN, LOAN_OFFICER, FIELD_OFFICER],
  'members.review': [ADMIN, LOAN_OFFICER, APPROVER],
  'members.link': [ADMIN, LOAN_OFFICER],
  'applications.create': [ADMIN, LOAN_OFFICER],
  'applications.review': [ADMIN, APPROVER],
  'loans.disburse': [ADMIN, CASHIER],
  'repayments.create': [ADMIN, FIELD_OFFICER, CASHIER],
  'alerts.manage': [ADMIN],
  'alerts.view': [ADMIN, APPROVER],
  'audit.verify': [ADMIN],
} satisfies Record<string, UserRole[]>;

export function can(user: UserProfile, permission: keyof typeof PERMISSIONS): boolean {
  return (PERMISSIONS[permission] as UserRole[]).includes(user.role);
}

export function isStaff(user: UserProfile): boolean {
  return user.role !== 'Borrower / Client';
}

export function needsTwoFactorEnrolment(user: UserProfile): boolean {
  return user.two_factor_required && !user.two_factor_enabled;
}
