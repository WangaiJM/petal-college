// Tools that were lent and have not come back, those due first at the top.
import { Link } from "react-router";
import type { StoreData } from "../../api/types";
import { formatDate } from "../../utils/date";

type Props = { out: StoreData["out"] };

const ToolsOut = ({ out }: Props) =>
  out.length === 0 ? (
    <p className="portal-muted">Every tool is in the store.</p>
  ) : (
    <div className="portal-table-wrap">
      <table className="portal-table">
        <thead><tr><th>Tool</th><th>With</th><th>Since</th><th>Due back</th></tr></thead>
        <tbody>
          {out.map((o) => (
            <tr key={o.id}>
              <td><Link to={`/portal/store/${o.itemId}`}>{o.itemName}</Link><br /><small className="portal-muted">{o.quantity} {o.unit}</small></td>
              <td>{o.person}<br /><small className="portal-muted">{o.cohortName}</small></td>
              <td className="nowrap">{formatDate(o.date)}</td>
              <td className="nowrap">{formatDate(o.dueOn) || "–"} {o.late && <span className="portal-status portal-status--failed">Late</span>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

export default ToolsOut;
