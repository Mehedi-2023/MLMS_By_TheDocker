import {
  BarChart3,
  Building2,
  ClipboardCheck,
  FileText,
  Landmark,
  Mail,
  Package,
  Shield,
  UserCog,
  Users,
  Wallet,
} from 'lucide-react';
import type { ActiveView, UserRole } from '@/types';

export interface NavItem {
  id: ActiveView;
  label: string;
  icon: typeof BarChart3;
  roles: UserRole[];
}

export const NAV_ITEMS: NavItem[] = [
  {
    id: 'dashboard',
    label: 'Analytics Dashboard',
    icon: BarChart3,
    roles: [
      'Administrator',
      'Loan Officer',
      'Approving Officer',
      'Field Officer',
      'Cashier / Collection Staff',
    ],
  },
  {
    id: 'field-collection',
    label: 'Field Collection',
    icon: Wallet,
    roles: ['Administrator', 'Field Officer', 'Cashier / Collection Staff'],
  },
  {
    id: 'members',
    label: 'Members & KYC',
    icon: Users,
    roles: ['Administrator', 'Loan Officer', 'Approving Officer', 'Field Officer'],
  },
  {
    id: 'loans',
    label: 'Loans & Approvals',
    icon: ClipboardCheck,
    roles: [
      'Administrator',
      'Loan Officer',
      'Approving Officer',
      'Cashier / Collection Staff',
    ],
  },
  {
    id: 'statements',
    label: 'Financial Statements',
    icon: Landmark,
    roles: [
      'Administrator',
      'Loan Officer',
      'Approving Officer',
      'Cashier / Collection Staff',
    ],
  },
  {
    id: 'reports',
    label: 'PDF & Compliance',
    icon: FileText,
    roles: [
      'Administrator',
      'Loan Officer',
      'Approving Officer',
      'Cashier / Collection Staff',
    ],
  },
  {
    id: 'alerts',
    label: 'Email Alerts',
    icon: Mail,
    roles: ['Administrator', 'Loan Officer', 'Field Officer'],
  },
  {
    id: 'branches',
    label: 'Branches',
    icon: Building2,
    roles: ['Administrator'],
  },
  {
    id: 'loan-products',
    label: 'Loan Products',
    icon: Package,
    roles: ['Administrator'],
  },
  {
    id: 'users',
    label: 'User Management',
    icon: UserCog,
    roles: ['Administrator'],
  },
  {
    id: 'audit-logs',
    label: 'Audit Logs',
    icon: Shield,
    roles: ['Administrator', 'Approving Officer'],
  },
];
