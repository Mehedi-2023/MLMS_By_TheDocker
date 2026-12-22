import type { KycStatus } from '@/types';

const STYLES: Record<KycStatus, string> = {
  VERIFIED: 'text-emerald-700 dark:text-emerald-400',
  PENDING: 'text-amber-600',
  REJECTED: 'text-red-600',
};

export function KycBadge({ status }: { status: KycStatus }) {
  return <span className={`font-medium ${STYLES[status]}`}>KYC {status}</span>;
}
