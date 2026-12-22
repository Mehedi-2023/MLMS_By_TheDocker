export interface FlatLoanQuote {
  principalAmount: number;
  interestRatePct: number;
  termWeeks: number;
  interestAmount: number;
  processingFee: number;
  totalPayable: number;
  weeklyInstallment: number;
}

function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/**
 * Exact flat-rate microfinance loan calculation.
 * Verified baseline: Principal = 50,000, Rate = 12%, Term = 50 weeks
 * => Interest = 6,000, Total = 56,000, Weekly Installment = 1,120.
 */
export function calculateFlatLoanQuote(
  principalAmount: number,
  interestRatePct: number,
  termWeeks: number,
  processingFeePct = 1.5
): FlatLoanQuote {
  const principalCents = Math.round(principalAmount * 100);
  const interestCents = Math.round((principalCents * interestRatePct) / 100);
  const feeCents = Math.round((principalCents * processingFeePct) / 100);
  const totalPayableCents = principalCents + interestCents;
  const weeklyCents = Math.round(totalPayableCents / termWeeks);

  return {
    principalAmount: principalCents / 100,
    interestRatePct: roundMoney(interestRatePct),
    termWeeks,
    interestAmount: interestCents / 100,
    processingFee: feeCents / 100,
    totalPayable: totalPayableCents / 100,
    weeklyInstallment: weeklyCents / 100,
  };
}

export interface ScheduleInstallment {
  installmentNo: number;
  dueDate: string;
  principalDue: number;
  interestDue: number;
  totalDue: number;
}

export function generateRepaymentSchedule(
  disbursedAtIso: string,
  principalAmount: number,
  interestAmount: number,
  termWeeks: number
): ScheduleInstallment[] {
  const startDate = new Date(disbursedAtIso);
  const totalPrincipalCents = Math.round(principalAmount * 100);
  const totalInterestCents = Math.round(interestAmount * 100);

  const basePrincipalCents = Math.floor(totalPrincipalCents / termWeeks);
  const baseInterestCents = Math.floor(totalInterestCents / termWeeks);

  let remainingPrincipalCents = totalPrincipalCents;
  let remainingInterestCents = totalInterestCents;

  const schedule: ScheduleInstallment[] = [];
  for (let idx = 1; idx <= termWeeks; idx++) {
    const due = new Date(startDate.getTime());
    due.setUTCDate(due.getUTCDate() + idx * 7);

    const pCents = idx === termWeeks ? remainingPrincipalCents : basePrincipalCents;
    const iCents = idx === termWeeks ? remainingInterestCents : baseInterestCents;
    remainingPrincipalCents -= pCents;
    remainingInterestCents -= iCents;

    schedule.push({
      installmentNo: idx,
      dueDate: due.toISOString().slice(0, 10),
      principalDue: pCents / 100,
      interestDue: iCents / 100,
      totalDue: (pCents + iCents) / 100,
    });
  }
  return schedule;
}
