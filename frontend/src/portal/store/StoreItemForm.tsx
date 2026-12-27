// Adds or edits a tool or material.
import { useState, type FormEvent } from "react";
import { api } from "../../api/client";
import type { StoreItem } from "../../api/types";
import { errorText } from "../../utils/errors";

type Props = { item?: StoreItem; onSaved: (message: string, id: string) => void; onCancel: () => void };

const StoreItemForm = ({ item, onSaved, onCancel }: Props) => {
  const [form, setForm] = useState({
    name: item?.name ?? "",
    kind: item?.kind ?? "tool",
    unit: item?.unit ?? "pieces",
    place: item?.place ?? "",
    minimum: String(item?.minimum ?? 0),
    note: item?.note ?? "",
    isActive: item?.isActive ?? true,
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const set = (key: keyof typeof form, value: string | boolean) => setForm({ ...form, [key]: value });

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const data = await api<{ message: string; id?: string }>(item ? `/store/items/${item.id}` : "/store/items", {
        method: item ? "PATCH" : "POST",
        body: { ...form, minimum: Number(form.minimum) },
      });
      onSaved(data.message, item?.id ?? data.id ?? "");
    } catch (err) {
      setError(errorText(err, "Could not save the item."));
      setSaving(false);
    }
  };

  return (
    <form className="portal-card portal-form portal-form--grid" onSubmit={handleSubmit}>
      <h3>{item ? "Edit item" : "New item"}</h3>
      <label className="portal-field">Name<input value={form.name} onChange={(e) => set("name", e.target.value)} maxLength={120} required /></label>
      <label className="portal-field">
        Kind
        <select value={form.kind} onChange={(e) => set("kind", e.target.value)}>
          <option value="tool">Tool: lent and brought back</option>
          <option value="material">Material: used up</option>
        </select>
      </label>
      <label className="portal-field">Counted in<input value={form.unit} onChange={(e) => set("unit", e.target.value)} placeholder="pieces, kg, bottles…" maxLength={30} required /></label>
      <label className="portal-field">Where it is kept (optional)<input value={form.place} onChange={(e) => set("place", e.target.value)} maxLength={80} /></label>
      <label className="portal-field">Buy more when below (0 for no warning)<input type="number" min={0} step="any" value={form.minimum} onChange={(e) => set("minimum", e.target.value)} required /></label>
      <label className="portal-field">Note (optional)<input value={form.note} onChange={(e) => set("note", e.target.value)} maxLength={300} /></label>
      {item && (
        <label className="portal-field portal-field--inline"><input type="checkbox" checked={form.isActive} onChange={(e) => set("isActive", e.target.checked)} /> Still used</label>
      )}
      {error && <p className="portal-error portal-form__note" role="alert">{error}</p>}
      <div className="portal-form__actions">
        <button className="portal-button" type="submit" disabled={saving}>{saving ? "Saving…" : "Save item"}</button>
        <button className="portal-button portal-button--light" type="button" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
};

export default StoreItemForm;
