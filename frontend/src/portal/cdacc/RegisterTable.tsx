// The registration list of a series: tick rows, then mark them as registered or remove them.
import { useState } from "react";
import { Link } from "react-router";
import type { SeriesEntry } from "../../api/types";
import { formatDate } from "../../utils/date";
import { entryClass, entryName } from "./cdaccOptions";

type Props = {
  rows: SeriesEntry[];
  today: string;
  onChange: (path: string, method: "POST" | "PUT", body: unknown) => Promise<boolean>;
};

const RegisterTable = ({ rows, today, onChange }: Props) => {
  const [ticked, setTicked] = useState<Set<string>>(new Set());
  const [registeredOn, setRegisteredOn] = useState(today);
  const [working, setWorking] = useState(false);

  // Those with a result are finished: there is nothing to tick them for.
  const open = rows.filter((r) => !r.outcome);
  const picked = open.filter((r) => ticked.has(r.id));
  const waiting = picked.filter((r) => !r.registeredOn);
  const done = picked.filter((r) => r.registeredOn);

  const toggle = (id: string) => {
    const next = new Set(ticked);
    if (!next.delete(id)) next.add(id);
    setTicked(next);
  };

  const send = async (path: string, list: SeriesEntry[], extra: object = {}) => {
    setWorking(true);
    if (await onChange(path, "POST", { ids: list.map((r) => r.id), ...extra })) setTicked(new Set());
    setWorking(false);
  };

  return (
    <>
      <div className="cdacc-actions">
        <span>{picked.length} ticked</span>
        <label>
          Registered on{" "}
          <input type="date" value={registeredOn} max={today} onChange={(e) => setRegisteredOn(e.target.value)} />
        </label>
        <button type="button" className="portal-button" disabled={working || waiting.length === 0 || !registeredOn} onClick={() => send("/register", waiting, { registeredOn })}>
          Mark {waiting.length || ""} as registered
        </button>
        {waiting.length > 0 && (
          <button
            type="button"
            className="portal-button portal-button--light"
            disabled={working}
            onClick={() => window.confirm(`Take ${waiting.length} off the list?`) && send("/remove", waiting)}
          >
            Remove {waiting.length} from the list
          </button>
        )}
        {done.length > 0 && (
          <button type="button" className="portal-button portal-button--light" disabled={working} onClick={() => send("/register", done, { registeredOn: "" })}>
            Undo registered for {done.length}
          </button>
        )}
      </div>
      <div className="portal-table-wrap">
        <table className="portal-table">
          <thead>
            <tr>
              <th>
                <input
                  type="checkbox"
                  aria-label="Tick all"
                  checked={open.length > 0 && picked.length === open.length}
                  disabled={open.length === 0}
                  onChange={(e) => setTicked(new Set(e.target.checked ? open.map((r) => r.id) : []))}
                />
              </th>
              <th>Trainee</th><th>CDACC no.</th><th>Unit</th><th>Cohort</th><th>Status</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className={ticked.has(r.id) ? "is-selected" : undefined}>
                <td>{!r.outcome && <input type="checkbox" aria-label={`${r.name}, ${r.unitName}`} checked={ticked.has(r.id)} onChange={() => toggle(r.id)} />}</td>
                <td>
                  <Link to={`/portal/trainees/${r.traineeId}`}>{r.name}</Link>
                  <br />
                  <small className="portal-muted">{r.admissionNo}{r.withdrawn && " · has withdrawn"}</small>
                </td>
                <td>{r.cdaccRegNo ?? <span className="portal-muted">None yet</span>}</td>
                <td>{r.unitName}<br /><small className="portal-muted">{r.unitCode}</small></td>
                <td>{r.cohortName}</td>
                <td>
                  <span className={entryClass(r)}>{entryName(r)}</span>
                  {r.registeredOn && <><br /><small className="portal-muted">Registered {formatDate(r.registeredOn)}</small></>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
};

export default RegisterTable;
