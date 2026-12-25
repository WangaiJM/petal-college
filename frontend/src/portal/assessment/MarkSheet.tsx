// The marks of one unit in one cohort. Its trainer and admins enter them; an admin releases them.
import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import { api } from "../../api/client";
import type { MarkSheetData, MarkSheetRow } from "../../api/types";
import { useAuth } from "../../auth/authContext";
import { errorText } from "../../utils/errors";
import ImportMarks from "./ImportMarks";
import { markText, outcomeClass, outcomeName, readMark, startEdit, type RowEdit } from "./assessmentOptions";

const MarkSheet = () => {
  const { id, unitId } = useParams();
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
  const address = `/assessment/cohorts/${id}/units/${unitId}`;

  const [data, setData] = useState<MarkSheetData | null>(null);
  const [edits, setEdits] = useState<Record<string, RowEdit>>({}); // by trainee: only the changed rows
  const [importing, setImporting] = useState(false);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const changed = Object.keys(edits).length;

  useEffect(() => {
    api<MarkSheetData>(address)
      .then(setData)
      .catch((err) => setError(errorText(err, "Could not load the marks.")));
  }, [address]);

  // The browser asks before closing the page with marks not saved.
  useEffect(() => {
    if (changed === 0) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [changed]);

  const reload = useCallback(async () => setData(await api<MarkSheetData>(address)), [address]);

  // Sends a change, then shows the sheet as it is now.
  const run = async (action: () => Promise<{ message: string }>) => {
    setWorking(true);
    setError("");
    setMessage("");
    try {
      const result = await action();
      setMessage(result.message);
      await reload();
      return true;
    } catch (err) {
      setError(errorText(err, "Something went wrong. Please try again."));
      return false;
    } finally {
      setWorking(false);
    }
  };

  if (!data) {
    return (
      <div>
        <p><Link to={`/portal/cohorts/${id}`}>← Cohort</Link></p>
        {error ? <p className="portal-error" role="alert">{error}</p> : <p className="portal-muted">Loading marks…</p>}
      </div>
    );
  }

  const { items, rows, rules } = data;
  const ready = rows.filter((r) => r.attemptId && !r.released && r.result).length;

  const edit = (row: MarkSheetRow, change: (old: RowEdit) => RowEdit) =>
    setEdits({ ...edits, [row.traineeId]: change(edits[row.traineeId] ?? startEdit(row)) });

  const save = async () => {
    const body: { traineeId: string; marks: Record<string, unknown>; comment: string }[] = [];
    for (const row of rows) {
      const typed = edits[row.traineeId];
      if (!typed) continue;
      const marks: Record<string, unknown> = {};
      for (const item of items) {
        const mark = readMark(typed.marks[item.id] ?? "");
        if (!mark) {
          setMessage("");
          setError(`${row.name}: ${item.name} should be a number, or A for absent.`);
          return;
        }
        marks[item.id] = mark;
      }
      body.push({ traineeId: row.traineeId, marks, comment: typed.comment });
    }
    if (await run(() => api(`${address}/marks`, { method: "PUT", body: { rows: body } }))) setEdits({});
  };

  const release = () => {
    if (!window.confirm(`Release ${ready} ${ready === 1 ? "result" : "results"}? The trainees and their guardians will see them, and the marks can no longer be changed.`)) return;
    run(() => api(`${address}/release`, { method: "POST" }));
  };

  const reopen = (row: MarkSheetRow) => {
    if (!window.confirm(`Take back ${row.name}'s result to correct it? She can't see it until you release it again.`)) return;
    run(() => api(`/assessment/attempts/${row.attemptId}/reopen`, { method: "POST" }));
  };

  return (
    <div>
      <p><Link to={`/portal/cohorts/${id}`}>← {data.cohortName}</Link></p>
      <h2>Marks: {data.unit.name}</h2>
      <p className="portal-muted">
        {data.unit.code} · {data.cohortName} · Pass mark {rules.passMark}%
        {rules.minPractical > 0 && `, at least ${rules.minPractical}% in the practical`}
      </p>

      {items.length === 0 ? (
        <p className="portal-notice">
          This unit has no assessments yet, so no marks can be entered.{" "}
          {isAdmin ? <Link to={`/portal/units/${unitId}/assessment`}>Set its assessments</Link> : "The office sets them."}
        </p>
      ) : (
        <>
          {!data.rulesConfirmed && (
            <p className="portal-notice">
              The pass mark is a placeholder until the office confirms it, so results may still change.
              {isAdmin && <> <Link to="/portal/assessment-rules">Check the assessment rules</Link> before releasing.</>}
            </p>
          )}
          {data.canEnter && (
            <p className="portal-muted">Type A for a trainee who was absent. Leave a box empty until it is marked.</p>
          )}
          {error && <p className="portal-error" role="alert">{error}</p>}
          {message && <p className="portal-success" role="status">{message}</p>}

          {rows.length === 0 ? (
            <p className="portal-muted">This cohort has no trainees yet.</p>
          ) : (
            <div className="portal-table-wrap">
              <table className="portal-table mark-sheet">
                <thead>
                  <tr>
                    <th>Trainee</th>
                    {items.map((item) => (
                      <th key={item.id}>
                        {item.name}
                        <br />
                        <small>/{item.outOf} · {item.weight}%</small>
                      </th>
                    ))}
                    <th>Comment</th>
                    <th>Result</th>
                    {data.canEnter && <th>Actions</th>}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => {
                    const typed = edits[row.traineeId];
                    const values = typed ?? startEdit(row);
                    const locked = !data.canEnter || row.released || row.hasLeft;
                    const last = row.earlier.at(-1);
                    return (
                      <tr key={row.traineeId} className={typed ? "is-selected" : undefined}>
                        <td>
                          {row.name}
                          <br />
                          <small className="portal-muted">
                            {row.admissionNo}
                            {row.hasLeft && " · has left"}
                            {row.number > 1 && ` · attempt ${row.number}`}
                          </small>
                        </td>
                        {items.map((item) => {
                          const before = last?.result?.items.find((i) => i.name === item.name);
                          return (
                            <td key={item.id}>
                              {locked ? (
                                markText(row.marks[item.id]) || "–"
                              ) : (
                                <input
                                  className="mark-sheet__mark"
                                  inputMode="decimal"
                                  aria-label={`${item.name}, ${row.name}`}
                                  value={values.marks[item.id] ?? ""}
                                  disabled={working}
                                  onChange={(e) => edit(row, (old) => ({ ...old, marks: { ...old.marks, [item.id]: e.target.value } }))}
                                />
                              )}
                              {before && <small className="mark-sheet__before">before: {markText(before)}</small>}
                            </td>
                          );
                        })}
                        <td>
                          {locked ? (
                            row.comment
                          ) : (
                            <input
                              className="mark-sheet__comment"
                              aria-label={`Comment, ${row.name}`}
                              maxLength={500}
                              value={values.comment}
                              disabled={working}
                              onChange={(e) => edit(row, (old) => ({ ...old, comment: e.target.value }))}
                            />
                          )}
                        </td>
                        <td>
                          {typed ? (
                            <span className="portal-muted">Not saved</span>
                          ) : row.result ? (
                            <>
                              <span className={outcomeClass(row.result.outcome)}>{outcomeName(row.result.outcome)}</span>{" "}
                              {row.result.overall}%{row.result.grade && ` · ${row.result.grade}`}
                              <br />
                              <small className="portal-muted">
                                {row.released ? "Released" : "Not released yet"}
                                {row.result.reasons.length > 0 && ` · ${row.result.reasons.join(". ")}`}
                              </small>
                            </>
                          ) : (
                            <span className="portal-muted">{Object.keys(row.marks).length > 0 ? "Marks missing" : "Not marked"}</span>
                          )}
                        </td>
                        {data.canEnter && (
                          <td className="portal-table__actions">
                            {row.released && row.result?.outcome === "not-yet-competent" && !row.hasLeft && (
                              <button
                                type="button"
                                disabled={working}
                                onClick={() => run(() => api(`${address}/reassess`, { method: "POST", body: { traineeId: row.traineeId } }))}
                              >
                                Reassess
                              </button>
                            )}
                            {row.released && isAdmin && (
                              <button type="button" disabled={working} onClick={() => reopen(row)}>Correct</button>
                            )}
                            {row.number > 1 && !row.released && Object.keys(row.marks).length === 0 && (
                              <button
                                type="button"
                                disabled={working}
                                onClick={() => run(() => api(`/assessment/attempts/${row.attemptId}`, { method: "DELETE" }))}
                              >
                                Cancel reassessment
                              </button>
                            )}
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {data.canEnter && rows.length > 0 && (
            <div className="portal-form__actions mark-sheet__buttons">
              <button type="button" className="portal-button" disabled={working || changed === 0} onClick={save}>
                {working ? "Working…" : changed > 0 ? `Save marks (${changed} changed)` : "Save marks"}
              </button>
              {isAdmin && (
                <button type="button" className="portal-button" disabled={working || changed > 0 || ready === 0} onClick={release}>
                  Release results ({ready})
                </button>
              )}
              {!importing && (
                <button type="button" className="portal-button portal-button--light" disabled={working || changed > 0} onClick={() => setImporting(true)}>
                  Import from a file
                </button>
              )}
            </div>
          )}
          {importing && <ImportMarks data={data} onImported={reload} onClose={() => setImporting(false)} />}
        </>
      )}
    </div>
  );
};

export default MarkSheet;
