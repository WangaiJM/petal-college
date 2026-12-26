// Fees received in each of the last six months, as columns. The full amount shows on hover or focus.
import type { DashboardFees } from "../../api/types";
import { kes } from "../fees/feeOptions";

type Props = { months: DashboardFees["months"] };

const short = (amount: number) => amount.toLocaleString("en-US", { notation: "compact", maximumFractionDigits: 1 }); // 12,500 is 12.5K
const nameOf = (month: string, style: "short" | "long") =>
  new Date(`${month}-01T00:00:00Z`).toLocaleDateString("en-GB", { month: style, timeZone: "UTC", ...(style === "long" ? { year: "numeric" } : {}) });

const FeesByMonth = ({ months }: Props) => {
  const highest = Math.max(...months.map((m) => m.amount), 1);
  return (
    <section className="dash-card">
      <div className="dash-card__head">
        <h3>Fees received by month</h3>
      </div>
      <p className="portal-muted">KES, last six months</p>
      <ul className="columns">
        {months.map(({ month, amount, payments }) => {
          const details = `${nameOf(month, "long")}: ${kes(amount)}, ${payments} ${payments === 1 ? "payment" : "payments"}`;
          return (
            <li key={month} tabIndex={0} aria-label={details}>
              <span className="columns__plot">
                <span className="columns__value">{short(amount)}</span>
                <span className="columns__bar" style={{ height: `${(amount / highest) * 100}%` }} />
              </span>
              <span className="columns__name">{nameOf(month, "short")}</span>
              <span className="columns__tip" aria-hidden="true">
                <strong>{kes(amount)}</strong>
                {nameOf(month, "long")}, {payments} {payments === 1 ? "payment" : "payments"}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
};

export default FeesByMonth;
