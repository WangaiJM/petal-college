// How one unit is assessed: its tests and practicals, their marks and weights. Admins edit; staff look.
import { useEffect, useState, type FormEvent } from "react";
import { Link, useParams } from "react-router";
import { api } from "../../api/client";
import type { AssessmentItem, AssessmentType, Unit } from "../../api/types";
import { useAuth } from "../../auth/authContext";
import { errorText } from "../../utils/errors";
import { assessmentTypes, typeName } from "./assessmentOptions";

type UnitData = { unit: Unit; programmeId: string; programmeName: string; items: AssessmentItem[]; emptyUnits: number };
// The number boxes hold text while being typed in. A new row has no id until it is saved.
type Row = { key: number; id?: string; name: string; type: AssessmentType; outOf: string; weight: string };

let nextKey = 1;
const newRow = (type: AssessmentType = "theory"): Row => ({ key: nextKey++, name: "", type, outOf: "100", weight: "" });
const toRows = (items: AssessmentItem[]): Row[] =>
  items.length > 0
    ? items.map((i) => ({ key: nextKey++, id: i.id, name: i.name, type: i.type, outOf: String(i.outOf), weight: String(i.weight) }))
    : [newRow("theory"), newRow("practical")];

const UnitAssessment = () => {
  const { unitId } = useParams();
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
  const [data, setData] = useState<UnitData | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [copyToEmpty, setCopyToEmpty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const show = (result: UnitData) => {
    setData(result);
    setRows(toRows(result.items));
    setCopyToEmpty(false);
  };

  useEffect(() => {
    api<UnitData>(`/assessment/units/${unitId}`)
      .then(show)
      .catch((err) => setError(errorText(err, "Could not load the unit.")));
  }, [unitId]);

  const setRow = (key: number, change: Partial<Row>) => setRows(rows.map((r) => (r.key === key ? { ...r, ...change } : r)));
  const total = Math.round(rows.reduce((sum, r) => sum + Number(r.weight), 0) * 100) / 100;

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const items = rows.map(({ id, name, type, outOf, weight }) => ({ id, name, type, outOf: Number(outOf), weight: Number(weight) }));
      const result = await api<{ message: string }>(`/assessment/units/${unitId}`, { method: "PUT", body: { items, copyToEmpty } });
      show(await api<UnitData>(`/assessment/units/${unitId}`));
      setMessage(result.message);
    } catch (err) {
      setError(errorText(err, "Could not save the assessments."));
    } finally {
      setSaving(false);
    }
  };

  if (!data) {
    return error ? <p className="portal-error" role="alert">{error}</p> : <p className="portal-muted">Loading unit…</p>;
  }

  return (
    <div>
      <p><Link to={`/portal/programmes/${data.programmeId}`}>← {data.programmeName}</Link></p>
      <h2>{data.unit.name}</h2>
      <p className="portal-muted">{data.unit.code} · How this unit is assessed, in every cohort</p>
      {error && <p className="portal-error" role="alert">{error}</p>}
      {message && <p className="portal-success" role="status">{message}</p>}

      {!isAdmin ? (
        data.items.length === 0 ? (
          <p className="portal-muted">The office has not set this unit's assessments yet.</p>
        ) : (
          <div className="portal-table-wrap">
            <table className="portal-table">
              <thead><tr><th>Assessment</th><th>Type</th><th>Out of</th><th>Weight</th></tr></thead>
              <tbody>
                {data.items.map((item) => (
                  <tr key={item.id}><td>{item.name}</td><td>{typeName(item.type)}</td><td>{item.outOf}</td><td>{item.weight}%</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      ) : (
        <form className="portal-card" onSubmit={handleSubmit}>
          {rows.map((row) => (
            <div key={row.key} className="item-row">
              <label className="portal-field">
                Assessment
                <input value={row.name} onChange={(e) => setRow(row.key, { name: e.target.value })} placeholder="e.g. Written test" maxLength={60} required />
              </label>
              <label className="portal-field">
                Type
                <select value={row.type} onChange={(e) => setRow(row.key, { type: e.target.value as AssessmentType })}>
                  {assessmentTypes.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                </select>
              </label>
              <label className="portal-field">
                Out of
                <input type="number" min={1} max={1000} value={row.outOf} onChange={(e) => setRow(row.key, { outOf: e.target.value })} required />
              </label>
              <label className="portal-field">
                Weight (%)
                <input type="number" min={1} max={100} step="any" value={row.weight} onChange={(e) => setRow(row.key, { weight: e.target.value })} required />
              </label>
              {rows.length > 1 && (
                <button type="button" className="link-button" onClick={() => setRows(rows.filter((r) => r.key !== row.key))}>Remove</button>
              )}
            </div>
          ))}
          <p className={total === 100 ? "portal-muted" : "portal-error"}>Weights add up to {total}%{total !== 100 && ". They must add up to 100%"}.</p>
          {data.emptyUnits > 0 && (
            <label className="portal-field portal-field--inline">
              <input type="checkbox" checked={copyToEmpty} onChange={(e) => setCopyToEmpty(e.target.checked)} />
              Also use these for the {data.emptyUnits} other {data.emptyUnits === 1 ? "unit" : "units"} in this programme with none yet
            </label>
          )}
          <div className="portal-form__actions">
            <button className="portal-button" type="submit" disabled={saving}>{saving ? "Saving…" : "Save"}</button>
            {rows.length < 12 && (
              <button type="button" className="portal-button portal-button--light" onClick={() => setRows([...rows, newRow()])}>Add an assessment</button>
            )}
          </div>
        </form>
      )}
    </div>
  );
};

export default UnitAssessment;
