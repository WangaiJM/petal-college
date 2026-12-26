// Sums for the dashboard. Pure functions.

// The last months up to this one, oldest first: lastMonths("2027-01-15", 3) is 2026-11, 2026-12, 2027-01.
export function lastMonths(today: string, count: number) {
  const [year, month] = today.split("-").map(Number);
  return Array.from({ length: count }, (_, i) => new Date(Date.UTC(year, month - count + i, 1)).toISOString().slice(0, 7));
}

// owed and credit are kept apart: one trainee's credit doesn't pay another's fees.
export function sumBalances(totals: { billed: number; paid: number; balance: number }[]) {
  const sum = (pick: (t: (typeof totals)[number]) => number) => totals.reduce((all, t) => all + pick(t), 0);
  return {
    billed: sum((t) => t.billed),
    paid: sum((t) => t.paid),
    owed: sum((t) => Math.max(t.balance, 0)),
    credit: sum((t) => Math.max(-t.balance, 0)),
    owing: totals.filter((t) => t.balance > 0).length, // trainees
  };
}
