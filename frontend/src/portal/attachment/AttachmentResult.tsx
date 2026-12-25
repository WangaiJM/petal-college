// A released result, with the marks it was made from.
import type { AttachmentResultData } from "../../api/types";
import { formatDate } from "../../utils/date";
import { markedByNames, outcomeName } from "./attachmentOptions";

type Props = { result: AttachmentResultData };

const AttachmentResult = ({ result }: Props) => (
  <>
    <p>
      <span className={`portal-status portal-status--${result.outcome === "competent" ? "live" : "failed"}`}>{outcomeName(result.outcome)}</span>{" "}
      <strong>{result.percent}%</strong> · pass mark {result.passMark}% · released {formatDate(result.releasedAt)}
    </p>
    <div className="portal-table-wrap">
      <table className="portal-table">
        <thead><tr><th>Marked</th><th>By</th><th>Mark</th></tr></thead>
        <tbody>
          {result.scores.map((s) => <tr key={s.name}><td>{s.name}</td><td>{markedByNames[s.by]}</td><td>{s.mark} of {s.outOf}</td></tr>)}
        </tbody>
      </table>
    </div>
    {result.comment && <p className="logbook__text">{result.comment}</p>}
    <p className="portal-muted">The college's own result, not a TVET CDACC one.</p>
  </>
);

export default AttachmentResult;
