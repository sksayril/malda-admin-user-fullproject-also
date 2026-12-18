export const BONUS_ELIGIBLE_TYPES = new Set(['DRD', 'FD', 'RD', 'FDRD']);
export const LOAN_INCENTIVE_TYPES = new Set(['EMI', 'LOAN', 'DAILY_LOAN', 'DIRECT LOAN', 'DAILY LOAN']);
export const DAILY_BONUS_SLAB_STEP = 50000;
export const MONTHLY_BONUS_PER_SLAB = 2000;

export interface DailyBonusDayEntry {
  dateKey: string; // YYYY-MM-DD
  dayNumber: number;
  eligibleAmount: number;
  qualified: boolean;
}

export interface AgentMonthlyBonusEvaluation {
  monthKey: string; // YYYY-MM
  todayKey: string;
  todayEligibleCollection: number;
  daysEvaluated: number;
  daysQualifiedCount: number;
  missedDaysCount: number;
  minDailyInMonth: number;
  totalMonthEligible: number;
  isQualified: boolean;
  eligibleSlabCount: number;
  projectedMonthlyBonus: number;
  disqualificationReason: string | null;
  dailyBreakdown: DailyBonusDayEntry[];
}

export function isEligibleBonusType(type?: string): boolean {
  if (!type) return false;
  return BONUS_ELIGIBLE_TYPES.has(type.trim().toUpperCase());
}

export function isLoanCollectionType(type?: string): boolean {
  if (!type) return false;
  return LOAN_INCENTIVE_TYPES.has(type.trim().toUpperCase());
}

export function evaluateAgentLoanIncentive(
  collections: Array<{ type?: string; amount?: number; date?: string; createdAt?: string | Date }>,
  adminIncentivePer50k: number = 1500,
  targetMonthKey?: string
) {
  const now = new Date();
  const currentMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const monthKey = targetMonthKey || currentMonthKey;
  const [yearStr, monthStr] = monthKey.split('-');
  const year = Number(yearStr) || now.getFullYear();
  const monthIndex = (Number(monthStr) || now.getMonth() + 1) - 1;
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const endDay = monthKey === currentMonthKey ? now.getDate() : daysInMonth;
  const todayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

  const dailyTotals: Record<string, number> = {};
  for (const col of collections) {
    if (!isLoanCollectionType(col.type)) continue;
    const key = toDateKey(col.date, col.createdAt);
    if (!key || !key.startsWith(monthKey)) continue;
    dailyTotals[key] = (dailyTotals[key] || 0) + (Number(col.amount) || 0);
  }

  let loanDaysQualifiedCount = 0;
  let loanMissedDaysCount = 0;
  let loanMinDailyInMonth = Infinity;
  let totalLoanMonthCollection = 0;

  for (let day = 1; day <= endDay; day++) {
    const dateKey = `${monthKey}-${String(day).padStart(2, '0')}`;
    const amt = dailyTotals[dateKey] || 0;
    if (amt >= DAILY_BONUS_SLAB_STEP) {
      loanDaysQualifiedCount += 1;
    } else {
      loanMissedDaysCount += 1;
    }
    if (amt < loanMinDailyInMonth) loanMinDailyInMonth = amt;
    totalLoanMonthCollection += amt;
  }

  if (loanMinDailyInMonth === Infinity) loanMinDailyInMonth = 0;
  const loanIsQualified = loanMissedDaysCount === 0 && endDay > 0;
  const loanSlabCount = loanIsQualified ? Math.floor(loanMinDailyInMonth / DAILY_BONUS_SLAB_STEP) : 0;
  const projectedLoanIncentive = loanSlabCount * Math.max(0, Number(adminIncentivePer50k) || 0);

  return {
    todayLoanCollection: dailyTotals[todayKey] || 0,
    totalLoanMonthCollection,
    loanDaysQualifiedCount,
    loanMissedDaysCount,
    loanMinDailyInMonth,
    loanIsQualified,
    loanSlabCount,
    projectedLoanIncentive,
  };
}

export function toDateKey(rawDate?: string | Date, fallbackCreatedAt?: string | Date): string | null {
  const tryParse = (val?: string | Date): Date | null => {
    if (!val) return null;
    if (val instanceof Date && !isNaN(val.getTime())) return val;
    const d = new Date(val);
    return isNaN(d.getTime()) ? null : d;
  };

  const parsed = tryParse(rawDate) || tryParse(fallbackCreatedAt);
  if (!parsed) return null;
  const y = parsed.getFullYear();
  const m = String(parsed.getMonth() + 1).padStart(2, '0');
  const d = String(parsed.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function evaluateAgentMonthlyBonus(
  collections: Array<{ type?: string; amount?: number; date?: string; createdAt?: string | Date }>,
  targetMonthKey?: string
): AgentMonthlyBonusEvaluation {
  const now = new Date();
  const currentMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const monthKey = targetMonthKey || currentMonthKey;
  const [yearStr, monthStr] = monthKey.split('-');
  const year = Number(yearStr) || now.getFullYear();
  const monthIndex = (Number(monthStr) || now.getMonth() + 1) - 1;

  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const isCurrentMonth = monthKey === currentMonthKey;
  const endDay = isCurrentMonth ? now.getDate() : daysInMonth;
  const todayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

  // Sum eligible (DRD, FD, RD — excluding Loans) collections per YYYY-MM-DD
  const dailyTotals: Record<string, number> = {};
  for (const col of collections) {
    if (!isEligibleBonusType(col.type)) continue;
    const key = toDateKey(col.date, col.createdAt);
    if (!key || !key.startsWith(monthKey)) continue;
    dailyTotals[key] = (dailyTotals[key] || 0) + (Number(col.amount) || 0);
  }

  const dailyBreakdown: DailyBonusDayEntry[] = [];
  let daysQualifiedCount = 0;
  let missedDaysCount = 0;
  let minDailyInMonth = Infinity;
  let totalMonthEligible = 0;

  for (let day = 1; day <= endDay; day++) {
    const dateKey = `${monthKey}-${String(day).padStart(2, '0')}`;
    const eligibleAmount = dailyTotals[dateKey] || 0;
    const qualified = eligibleAmount >= DAILY_BONUS_SLAB_STEP;

    if (qualified) {
      daysQualifiedCount += 1;
    } else {
      missedDaysCount += 1;
    }
    if (eligibleAmount < minDailyInMonth) {
      minDailyInMonth = eligibleAmount;
    }
    totalMonthEligible += eligibleAmount;

    dailyBreakdown.push({
      dateKey,
      dayNumber: day,
      eligibleAmount,
      qualified,
    });
  }

  if (minDailyInMonth === Infinity) minDailyInMonth = 0;

  const isQualified = missedDaysCount === 0 && endDay > 0;
  const eligibleSlabCount = isQualified
    ? Math.floor(minDailyInMonth / DAILY_BONUS_SLAB_STEP)
    : 0;
  const projectedMonthlyBonus = eligibleSlabCount * MONTHLY_BONUS_PER_SLAB;

  const firstMissed = dailyBreakdown.find((d) => !d.qualified);
  const disqualificationReason = isQualified
    ? null
    : firstMissed
    ? `Day ${firstMissed.dayNumber} (${firstMissed.dateKey}) had ₹${firstMissed.eligibleAmount.toLocaleString('en-IN')} (< ₹50,000 required daily)`
    : 'Daily ₹50,000 target not met';

  return {
    monthKey,
    todayKey,
    todayEligibleCollection: dailyTotals[todayKey] || 0,
    daysEvaluated: endDay,
    daysQualifiedCount,
    missedDaysCount,
    minDailyInMonth,
    totalMonthEligible,
    isQualified,
    eligibleSlabCount,
    projectedMonthlyBonus,
    disqualificationReason,
    dailyBreakdown,
  };
}
