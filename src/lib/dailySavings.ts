export interface DailySavingsSlab {
  dailyDeposit: number;
  totalDays: number;
  totalDeposit: number;
  estimatedInterest: number;
  maturityAmount: number;
}

export const DAILY_SAVINGS_DAYS = 365;
export const MIN_DAILY_DEPOSIT = 10;
export const MAX_DAILY_DEPOSIT = 2000;
export const DAILY_DEPOSIT_STEP = 10;

/**
 * Exact calculation from "Daily Savings Scheme.pdf":
 * - 365 Days tenure
 * - Slabs: Rs. 10 to Rs. 2,000 (step Rs. 10)
 * - Rs. 100 daily deposit => Rs. 36,500 total deposit, Rs. 2,000 estimated interest, Rs. 38,500 maturity
 */
export function calculateDailySavings(dailyDeposit: number, days: number = DAILY_SAVINGS_DAYS): DailySavingsSlab {
  const safeDaily = Math.max(MIN_DAILY_DEPOSIT, Math.round(Number(dailyDeposit) || MIN_DAILY_DEPOSIT));
  const safeDays = Math.max(1, Math.round(Number(days) || DAILY_SAVINGS_DAYS));
  const totalDeposit = safeDaily * safeDays;
  const estimatedInterest = Math.round((safeDaily * 20 * safeDays) / DAILY_SAVINGS_DAYS);
  const maturityAmount = totalDeposit + estimatedInterest;

  return {
    dailyDeposit: safeDaily,
    totalDays: safeDays,
    totalDeposit,
    estimatedInterest,
    maturityAmount,
  };
}

/**
 * Generates all 200 slabs (Rs. 10 to Rs. 2,000 in Rs. 10 increments) from the PDF.
 */
export function getAllDailySavingsSlabs(): DailySavingsSlab[] {
  const slabs: DailySavingsSlab[] = [];
  for (let amt = MIN_DAILY_DEPOSIT; amt <= MAX_DAILY_DEPOSIT; amt += DAILY_DEPOSIT_STEP) {
    slabs.push(calculateDailySavings(amt, DAILY_SAVINGS_DAYS));
  }
  return slabs;
}
