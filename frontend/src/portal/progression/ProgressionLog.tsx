// What was done with a cohort before: moves and completions, newest first.
import type { ProgressionStep } from "../../api/types";
import { formatDate, formatDateTime } from "../../utils/date";
import { people } from "./progressionOptions";

type Props = { runs: ProgressionStep[]; busy: boolean; onUndo: (run: ProgressionStep) => void };

const title = (run: ProgressionStep) =>
  run.kind === "module"
    ? `Moved from module ${run.fromModule} to module ${run.toModule}${run.toYear !== run.fromYear ? `, year ${run.toYear}` : ""}`
    : `${people(run.entries.length)} completed on ${formatDate(run.completedOn)}${run.finishedCohort ? ", and the cohort finished" : ""}`;

const ProgressionLog = ({ runs, busy, onUndo }: Props) => (
  <section className="portal-card progression-history">
    <h3>History</h3>
    {runs.length === 0 && <p className="portal-muted">Nothing has been done here yet.</p>}
    <ul className="progression-log">
      {runs.map((run) => (
        <li key={run.id}>
          <strong>{title(run)}</strong> {run.undoneAt && <span className="portal-status">Undone</span>}
          {run.canUndo && <button type="button" className="link-button" disabled={busy} onClick={() => onUndo(run)}>Undo</button>}
          <br />
          <small className="portal-muted">
            {formatDateTime(run.at)}{run.byName && ` by ${run.byName}`}
            {run.undoneAt && ` · Undone ${formatDateTime(run.undoneAt)}${run.undoneByName ? ` by ${run.undoneByName}` : ""}`}
          </small>
          {run.entries.length > 0 && (
            <details>
              <summary>{run.kind === "module" ? `${people(run.entries.length)} took units with them` : "Who completed"}</summary>
              <ul>
                {run.entries.map((e) => (
                  <li key={e.traineeId}>{e.name} ({e.admissionNo}){e.carried.length > 0 && `: ${e.carried.join(", ")}`}</li>
                ))}
              </ul>
            </details>
          )}
        </li>
      ))}
    </ul>
  </section>
);

export default ProgressionLog;
