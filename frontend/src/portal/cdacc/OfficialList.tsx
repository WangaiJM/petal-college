// A trainee's CDACC registrations and official results, one line for each time she was entered.
import type { OfficialEntry } from "../../api/types";
import { formatDate } from "../../utils/date";
import { entryClass, entryName } from "./cdaccOptions";

type Props = { entries: OfficialEntry[] };

const OfficialList = ({ entries }: Props) => {
  if (entries.length === 0) return <p className="portal-muted">Not registered with CDACC for any unit yet.</p>;
  return (
    <ul className="results-list">
      {entries.map((e) => (
        <li key={e.id}>
          <div>{e.unit.name}<br /><small className="portal-muted">{e.unit.code}</small></div>
          <div>
            <span className={entryClass(e)}>{entryName(e)}</span>{e.grade && ` ${e.grade}`}
            <br />
            <small className="portal-muted">
              {[e.seriesName, e.resultOn ? `Result ${formatDate(e.resultOn)}` : e.registeredOn && `Registered ${formatDate(e.registeredOn)}`].filter(Boolean).join(" · ")}
            </small>
          </div>
        </li>
      ))}
    </ul>
  );
};

export default OfficialList;
