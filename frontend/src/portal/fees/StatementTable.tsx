// Charges and payments in order, with the balance after each.
import type { FeeStatement } from "../../api/types";
import { formatDate } from "../../utils/date";
import { amountText } from "./feeOptions";

type Props = { lines: FeeStatement["lines"] };

const StatementTable = ({ lines }: Props) =>
  lines.length === 0 ? (
    <p className="portal-muted">Nothing has been billed or paid yet.</p>
  ) : (
    <div className="portal-table-wrap">
      <table className="portal-table">
        <thead><tr><th>Date</th><th>Details</th><th>Charged</th><th>Paid</th><th>Balance</th></tr></thead>
        <tbody>
          {lines.map((l, i) => (
            <tr key={i}>
              <td>{formatDate(l.date)}</td>
              <td>{l.description}</td>
              <td>{l.charge > 0 && amountText(l.charge)}</td>
              <td>{l.payment > 0 && amountText(l.payment)}</td>
              <td>{amountText(l.balance)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

export default StatementTable;
