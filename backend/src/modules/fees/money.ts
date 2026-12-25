// Fee sums and words. Plain functions, so they can be tested alone. Amounts are whole shillings.
export type FeeItem = { name: string; amount: number };

export const sumItems = (items: FeeItem[]) => items.reduce((sum, item) => sum + item.amount, 0);

// aid: the share a bursary or sponsor covers. It is rounded to whole shillings, so the total is whole too.
export function invoiceTotals(items: FeeItem[], aidPercent: number) {
  const gross = sumItems(items);
  const aidAmount = Math.round((gross * aidPercent) / 100);
  return { aidAmount, total: gross - aidAmount };
}

// "KES 12,500"
export const kes = (amount: number) => `KES ${amount.toLocaleString("en-KE")}`;

// What is left to pay, in words.
export function balanceText(balance: number) {
  if (balance > 0) return `Balance due: ${kes(balance)}`;
  return balance < 0 ? `Credit: ${kes(-balance)}` : "Nothing is owed.";
}

export type StatementEntry = { date: string; description: string; charge: number; payment: number };

// Charges and payments by date with a running balance. On the same day the charges come first.
export function statementLines(charges: StatementEntry[], payments: StatementEntry[]) {
  let balance = 0;
  return [...charges, ...payments] // sort() keeps the order of equal dates
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((entry) => {
      balance += entry.charge - entry.payment;
      return { ...entry, balance };
    });
}
