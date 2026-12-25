// The official results of a series, typed in from what CDACC sent.
import { useState } from "react";
import type { OfficialOutcome, SeriesEntry } from "../../api/types";
import { formatDate } from "../../utils/date";
import { officialOutcomes } from "./cdaccOptions";

type Props = {
  rows: SeriesEntry[];
  today: string;
  onChange: (path: string, method: "POST" | "PUT", body: unknown) => Promise<boolean>;
};
type Edit = { outcome: OfficialOutcome | ""; grade: string };

const ResultsTable = ({ rows, today, onChange }: Props) => {
  const [edits, setEdits] = useState<Record<string, Edit>>({}); // by entry id
  const [resultOn, setResultOn] = useState(today);
  const [saving, setSaving] = useState(false);

  const savedOf = (r: SeriesEntry): Edit => ({ outcome: r.outcome ?? "", grade: r.grade ?? "" });
  const changed = rows.filter((r) => edits[r.id] && (edits[r.id].outcome !== (r.outcome ?? "") || edits[r.id].grade.trim() !== (r.grade ?? "")));

  const save = async () => {
    const cleared = changed.filter((r) => r.outcome && !edits[r.id].outcome).length;
    if (cleared > 0 && !window.confirm(`Take away ${cleared} ${cleared === 1 ? "result" : "results"} already saved?`)) return;
    setSaving(true);
    const body = { resultOn, rows: changed.map((r) => ({ id: r.id, before: r.outcome ?? "", ...edits[r.id] })) };
    if (await onChange("/results", "PUT", body)) setEdits({});
    setSaving(false);
  };

  return (
    <>
      <p className="portal-muted">
        These are CDACC's results. They don't change the college's own, and trainees and their guardians see them as soon as they are saved.
      </p>
      <div className="cdacc-actions">
        <label>
          Date of these results{" "}
          <input type="date" value={resultOn} max={today} onChange={(e) => setResultOn(e.target.value)} />
        </label>
        <button type="button" className="portal-button" disabled={saving || changed.length === 0 || !resultOn} onClick={save}>
          {saving ? "Saving…" : `Save ${changed.length || ""} ${changed.length === 1 ? "result" : "results"}`}
        </button>
      </div>
      <div className="portal-table-wrap">
        <table className="portal-table">
          <thead><tr><th>Trainee</th><th>CDACC no.</th><th>Unit</th><th>Official result</th><th>Grade, if any</th><th>Dated</th></tr></thead>
          <tbody>
            {rows.map((r) => {
              const edit = edits[r.id] ?? savedOf(r);
              return (
                <tr key={r.id} className={changed.includes(r) ? "is-selected" : undefined}>
                  <td>{r.name}<br /><small className="portal-muted">{r.admissionNo}</small></td>
                  <td>{r.cdaccRegNo}</td>
                  <td>{r.unitName}<br /><small className="portal-muted">{r.unitCode}</small></td>
                  <td>
                    <select
                      aria-label={`Result of ${r.name} in ${r.unitName}`}
                      value={edit.outcome}
                      onChange={(e) => setEdits({ ...edits, [r.id]: { outcome: e.target.value as Edit["outcome"], grade: e.target.value ? edit.grade : "" } })}
                    >
                      <option value="">No result yet</option>
                      {officialOutcomes.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                    </select>
                  </td>
                  <td>
                    <input
                      className="cdacc-grade"
                      aria-label={`Grade of ${r.name} in ${r.unitName}`}
                      value={edit.grade}
                      maxLength={40}
                      disabled={!edit.outcome}
                      onChange={(e) => setEdits({ ...edits, [r.id]: { ...edit, grade: e.target.value } })}
                    />
                  </td>
                  <td>{formatDate(r.resultOn)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
};

export default ResultsTable;
