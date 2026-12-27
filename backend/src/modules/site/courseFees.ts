// What the website's course cards say about fees, worked out from the fee structures. Pure, so it
// can be tested alone.

export type TermFees = { year: number; term: number; items: { name: string; amount: number }[] };

// `structures` are one course's terms for the first year of study, in any calendar year.
// - All three terms entered: each item added up over the year ("Tuition", "Lunch"), and the total.
// - Only some terms entered: what each of those terms costs. A yearly total would be wrong.
// - A short course is paid once, so its only term is its whole price.
export function courseFees(structures: TermFees[], isShort: boolean) {
  const priced = structures.filter((s) => s.items.some((item) => item.amount > 0));
  if (priced.length === 0) return undefined;

  // The newest year entered: that is what someone applying now will pay.
  const year = Math.max(...priced.map((s) => s.year));
  const terms = priced.filter((s) => s.year === year).sort((a, b) => a.term - b.term);
  const sum = (items: { amount: number }[]) => items.reduce((total, item) => total + item.amount, 0);

  const isWhole = terms.length === 3 || (isShort && terms.length === 1);
  if (!isWhole) {
    return { title: `First-Year Fees, ${year}`, lines: terms.map((t) => ({ name: `Term ${t.term}`, amount: sum(t.items) })) };
  }

  const lines: { name: string; amount: number }[] = [];
  for (const item of terms.flatMap((t) => t.items)) {
    if (item.amount === 0) continue;
    const line = lines.find((l) => l.name.toLowerCase() === item.name.toLowerCase());
    if (line) line.amount += item.amount;
    else lines.push({ name: item.name, amount: item.amount });
  }
  return { title: isShort ? `Course Fees, ${year}` : `First-Year Fees, ${year}`, lines, total: sum(lines) };
}

// "6 months", "1 year", "2 years", "18 months"
export function durationText(months?: number | null) {
  if (!months) return undefined;
  const [count, unit] = months % 12 === 0 ? [months / 12, "year"] : [months, "month"];
  return `${count} ${unit}${count === 1 ? "" : "s"}`;
}
