import type { LoanProduct } from '@/types';

/** 50,000, or the closest amount the product allows. */
export function defaultAmount(product: LoanProduct): number {
  return Math.min(Math.max(50_000, Number(product.min_amount)), Number(product.max_amount));
}
