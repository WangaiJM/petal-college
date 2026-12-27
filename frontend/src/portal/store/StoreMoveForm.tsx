// Records something coming into the store, going out, or a corrected count.
import { useEffect, useState, type FormEvent } from "react";
import { api } from "../../api/client";
import type { Cohort, StoreItemData } from "../../api/types";
import { errorText } from "../../utils/errors";

type Kind = "issued" | "received" | "count";
type Props = { data: StoreItemData; onSaved: (message: string) => void };

const StoreMoveForm = ({ data: { item, today }, onSaved }: Props) => {
  const [kind, setKind] = useState<Kind>(item.inStore > 0 ? "issued" : "received");
  const [form, setForm] = useState({ quantity: "", date: today, person: "", cohortId: "", dueOn: "", supplier: "", cost: "", reference: "", note: "" });
  const [cohorts, setCohorts] = useState<Cohort[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const set = (key: keyof typeof form, value: string) => setForm({ ...form, [key]: value });

  useEffect(() => {
    api<{ cohorts: Cohort[] }>("/cohorts")
      .then((data) => setCohorts(data.cohorts.filter((c) => c.isActive)))
      .catch((err) => setError(errorText(err, "Could not load the cohorts.")));
  }, []);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    const { date, note, person, cohortId, dueOn, supplier, reference } = form;
    const quantity = Number(form.quantity);
    const bodies = {
      issued: { kind, quantity, date, person, cohortId, dueOn, note },
      received: { kind, quantity, date, supplier, cost: form.cost === "" ? null : Number(form.cost), reference, note },
      count: { kind, counted: quantity, date, note },
    };
    try {
      onSaved((await api<{ message: string }>(`/store/items/${item.id}/moves`, { method: "POST", body: bodies[kind] })).message);
    } catch (err) {
      setError(errorText(err, "Could not save."));
      setSaving(false);
    }
  };

  const tabs: [Kind, string][] = [["issued", "Give out"], ["received", "Receive"], ["count", "Correct the count"]];
  const step = item.kind === "tool" ? 1 : "any";
  return (
    <form className="portal-card portal-form portal-form--grid" onSubmit={handleSubmit}>
      <div className="filter-pills portal-form__note">
        {tabs.map(([value, label]) => (
          <button key={value} type="button" className={kind === value ? "is-active" : undefined} aria-pressed={kind === value} onClick={() => { setKind(value); setError(""); }}>{label}</button>
        ))}
      </div>
      <label className="portal-field">
        {kind === "count" ? `Counted in the store now (${item.unit})` : `How many (${item.unit})`}
        <input type="number" min={0} step={step} value={form.quantity} onChange={(e) => set("quantity", e.target.value)} required />
      </label>
      <label className="portal-field">Date<input type="date" max={today} value={form.date} onChange={(e) => set("date", e.target.value)} required /></label>
      {kind === "issued" && (
        <>
          <label className="portal-field">Given to<input value={form.person} onChange={(e) => set("person", e.target.value)} maxLength={100} required /></label>
          <label className="portal-field">
            For cohort (optional)
            <select value={form.cohortId} onChange={(e) => set("cohortId", e.target.value)}>
              <option value="">None</option>
              {cohorts.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </label>
          {item.kind === "tool" && <label className="portal-field">Due back (optional)<input type="date" min={form.date} value={form.dueOn} onChange={(e) => set("dueOn", e.target.value)} /></label>}
        </>
      )}
      {kind === "received" && (
        <>
          <label className="portal-field">From (optional)<input value={form.supplier} onChange={(e) => set("supplier", e.target.value)} placeholder="Shop or donor" maxLength={120} /></label>
          <label className="portal-field">Cost of all, KES (optional)<input type="number" min={0} step={1} value={form.cost} onChange={(e) => set("cost", e.target.value)} /></label>
          <label className="portal-field">Invoice or delivery number (optional)<input value={form.reference} onChange={(e) => set("reference", e.target.value)} maxLength={60} /></label>
        </>
      )}
      <label className="portal-field">{kind === "count" ? "Why is it different?" : "Note (optional)"}<input value={form.note} onChange={(e) => set("note", e.target.value)} maxLength={300} required={kind === "count"} /></label>
      {error && <p className="portal-error portal-form__note" role="alert">{error}</p>}
      <div className="portal-form__actions"><button className="portal-button" type="submit" disabled={saving}>{saving ? "Saving…" : "Save"}</button></div>
    </form>
  );
};

export default StoreMoveForm;
