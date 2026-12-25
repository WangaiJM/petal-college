// Attachments in a table, with what still needs doing for each.
import { Link } from "react-router";
import type { AttachmentRow } from "../../api/types";
import { attachmentNeeds, datesText, outcomeName, stateClass, stateNames } from "./attachmentOptions";

type Props = { rows: AttachmentRow[]; visitsNeeded: number };

const AttachmentTable = ({ rows, visitsNeeded }: Props) => (
  <div className="portal-table-wrap">
    <table className="portal-table">
      <thead><tr><th>Trainee</th><th>Host</th><th>Dates</th><th>Assessor</th><th>State</th><th>To do</th></tr></thead>
      <tbody>
        {rows.map((a) => (
          <tr key={a.id}>
            <td><Link to={`/portal/attachments/${a.id}`}>{a.traineeName}</Link><br /><small className="portal-muted">{a.admissionNo} · {a.cohortName}</small></td>
            <td>{a.hostName}<br /><small className="portal-muted">{a.town}</small></td>
            <td>{datesText(a)}</td>
            <td>{a.assessorName ?? "–"}</td>
            <td>
              <span className={stateClass(a.state)}>{stateNames[a.state]}</span>
              {a.outcome && <><br /><small>{outcomeName(a.outcome)}, {a.percent}%</small></>}
            </td>
            <td>{attachmentNeeds(a, visitsNeeded).join(" · ") || "–"}</td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

export default AttachmentTable;
