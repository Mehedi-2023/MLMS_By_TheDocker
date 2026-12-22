import { useEffect, useState } from 'react';
import { useDebounced } from '@/lib/useDebounced';
import type { LoanProduct, LoanQuote } from '@/types';
import { loansApi } from './api';

/** Server-side quote for the chosen product, so the preview always matches the real loan. */
export function useLoanQuote(product: LoanProduct | undefined, amount: string): LoanQuote | null {
  const [quote, setQuote] = useState<LoanQuote | null>(null);
  const settledAmount = useDebounced(amount);

  useEffect(() => {
    if (!product || !(Number(settledAmount) > 0)) {
      setQuote(null);
      return;
    }
    let current = true;
    loansApi
      .quote(product, settledAmount)
      .then((result) => current && setQuote(result))
      .catch(() => current && setQuote(null));
    return () => {
      current = false;
    };
  }, [product, settledAmount]);

  return quote;
}
