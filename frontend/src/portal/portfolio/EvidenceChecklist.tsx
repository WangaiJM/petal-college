// The evidence a trainee must give for one unit. Admins edit; staff look.
import { useEffect, useState, type FormEvent } from "react";
import { Link, useParams } from "react-router";
import { api } from "../../api/client";
import type { ChecklistItem, Unit } from "../../api/types";
import { useAuth } from "../../auth/authContext";
import { errorText } from "../../utils/errors";

type ChecklistData = { unit: Unit; programmeId: string; programmeName: string; items: ChecklistItem[]; emptyUnits: number };
type Row = { key: number; id?: string; name: string; note: string; required: boolean }; // a new row has no id until it is saved

const MAX_ITEMS = 20; // same as the backend
let nextKey = 1;
const newRow = (): Row => ({ key: nextKey++, name: "", note: "", required: true });

const EvidenceChecklist = () => {
  const { unitId } = useParams();
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
  const [data, setData] = useState<ChecklistData | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [copyToEmpty, setCopyToEmpty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const show = (result: ChecklistData) => {
    setData(result);
    setRows(result.items.length > 0 ? result.items.map((i) => ({ key: nextKey++, id: i.id, name: i.name, note: i.note ?? "", required: i.required })) : [newRow()]);
    setCopyToEmpty(false);
  };

  useEffect(() => {
    api<ChecklistData>(`/portfolio/units/${unitId}`)
      .then(show)
      .catch((err) => setError(errorText(err, "Could not load the unit.")));
  }, [unitId]);

  const setRow = (key: number, change: Partial<Row>) => setRows(rows.map((r) => (r.key === key ? { ...r, ...change } : r)));

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const items = rows.map(({ id, name, note, required }) => ({ id, name, note, required }));
      const result = await api<{ message: string }>(`/portfolio/units/${unitId}`, { method: "PUT", body: { items, copyToEmpty } });
      show(await api<ChecklistData>(`/portfolio/units/${unitId}`));
      setMessage(result.message);
    } catch (err) {
      setError(errorText(err, "Could not save the checklist."));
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
      <p className="portal-muted">{data.unit.code} · The evidence each trainee gives for this unit, in every cohort</p>
      {error && <p className="portal-error" role="alert">{error}</p>}
      {message && <p className="portal-success" role="status">{message}</p>}

      {!isAdmin ? (
        data.items.length === 0 ? (
          <p className="portal-muted">The office has not set this unit's evidence yet.</p>
        ) : (
          <ul className="portal-list">
            {data.items.map((item) => (
              <li key={item.id}>
                {item.name}{!item.required && " (optional)"}
                {item.note && <><br /><small className="portal-muted">{item.note}</small></>}
              </li>
            ))}
          </ul>
        )
      ) : (
        <form className="portal-card" onSubmit={handleSubmit}>
          {rows.length === 0 && <p className="portal-muted">No evidence is asked for in this unit.</p>}
          {rows.map((row) => (
            <div key={row.key} className="item-row item-row--evidence">
              <label className="portal-field">
                Evidence
                <input value={row.name} onChange={(e) => setRow(row.key, { name: e.target.value })} placeholder="e.g. Photo of the finished work" maxLength={120} required />
              </label>
              <label className="portal-field">
                Note for the trainee (optional)
                <input value={row.note} onChange={(e) => setRow(row.key, { note: e.target.value })} maxLength={300} />
              </label>
              <label className="portal-field portal-field--inline">
                <input type="checkbox" checked={row.required} onChange={(e) => setRow(row.key, { required: e.target.checked })} />
                Required
              </label>
              <button type="button" className="link-button" onClick={() => setRows(rows.filter((r) => r.key !== row.key))}>Remove</button>
            </div>
          ))}
          {data.emptyUnits > 0 && rows.length > 0 && (
            <label className="portal-field portal-field--inline">
              <input type="checkbox" checked={copyToEmpty} onChange={(e) => setCopyToEmpty(e.target.checked)} />
              Also use this for the {data.emptyUnits} other {data.emptyUnits === 1 ? "unit" : "units"} in this programme with none yet
            </label>
          )}
          <div className="portal-form__actions">
            <button className="portal-button" type="submit" disabled={saving}>{saving ? "Saving…" : "Save"}</button>
            {rows.length < MAX_ITEMS && (
              <button type="button" className="portal-button portal-button--light" onClick={() => setRows([...rows, newRow()])}>Add an item</button>
            )}
          </div>
        </form>
      )}
    </div>
  );
};

export default EvidenceChecklist;
