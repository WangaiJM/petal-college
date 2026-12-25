// A trainee's CDACC certificates. onEdit is given only to those who may change them.
import type { Certificate } from "../../api/types";
import { formatDate } from "../../utils/date";
import { certificateKindName } from "./cdaccOptions";

type Props = { certificates: Certificate[]; onEdit?: (certificate: Certificate) => void };

const CertificateList = ({ certificates, onEdit }: Props) => (
  <ul className="results-list">
    {certificates.map((c) => (
      <li key={c.id}>
        <div>
          {c.course}
          <br />
          <small className="portal-muted">{[certificateKindName(c.kind), c.number && `No. ${c.number}`].filter(Boolean).join(" · ")}</small>
        </div>
        <div>
          <span className={`portal-status portal-status--${c.collectedOn ? "live" : "scheduled"}`}>{c.collectedOn ? "Collected" : "At the college"}</span>
          {onEdit && <> <button type="button" className="link-button" onClick={() => onEdit(c)}>Edit</button></>}
          <br />
          <small className="portal-muted">
            Received {formatDate(c.receivedOn)}
            {c.collectedOn && ` · Collected ${formatDate(c.collectedOn)}${c.collectedBy ? ` by ${c.collectedBy}` : ""}`}
            {c.note && <><br />{c.note}</>}
          </small>
        </div>
      </li>
    ))}
  </ul>
);

export default CertificateList;
