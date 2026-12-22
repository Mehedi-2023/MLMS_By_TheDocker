import { api } from '@/lib/apiClient';
import type { PaymentChannel, RepaymentRecord } from '@/types';

export interface NewRepayment {
  loan: number;
  amount: string;
  payment_channel: PaymentChannel;
  notes: string;
}

export const repaymentsApi = {
  /** Reusing `idempotencyKey` returns the first receipt instead of posting the payment twice. */
  create: (input: NewRepayment, idempotencyKey: string) =>
    api.post<RepaymentRecord>('/repayments/', input, { 'Idempotency-Key': idempotencyKey }),
};

export function newIdempotencyKey(): string {
  // crypto.randomUUID is missing on plain-HTTP origins, getRandomValues is not.
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, '0')).join('');
}
