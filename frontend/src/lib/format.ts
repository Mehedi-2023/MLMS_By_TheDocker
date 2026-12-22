const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

/** The API sends money as decimal strings. Convert only for display, never to calculate a balance. */
export function formatMoney(value: string | number | null | undefined): string {
  return currency.format(Number(value ?? 0));
}

export function formatPercent(value: string | number): string {
  return `${Number(value)}%`;
}

export function formatDateTime(value: string): string {
  return new Date(value).toLocaleString();
}

/** READY_FOR_DISBURSEMENT -> READY FOR DISBURSEMENT */
export function formatCode(value: string): string {
  return value.replace(/_/g, ' ');
}

export function todayStamp(): string {
  return new Date().toISOString().slice(0, 10);
}
