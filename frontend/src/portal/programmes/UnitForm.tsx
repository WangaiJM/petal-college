// Add or edit one unit of competency.
import { useState, type FormEvent } from "react";
import { api } from "../../api/client";
import type { Programme, Unit, UnitKind } from "../../api/types";
import { errorText } from "../../utils/errors";
import { moduleName, unitKinds } from "./programmeOptions";

type Props = {
  programme: Programme;
  unit?: Unit; // left out when adding
  onSaved: (message: string) => void;
  onCancel: () => void;
};

const UnitForm = ({ programme, unit, onSaved, onCancel }: Props) => {
  const [code, setCode] = useState(unit?.code ?? "");
  const [name, setName] = useState(unit?.name ?? "");
  const [kind, setKind] = useState<UnitKind>(unit?.kind ?? "core");
  const [moduleNumber, setModuleNumber] = useState(unit?.moduleNumber ?? 1);
  const [hours, setHours] = useState(String(unit?.hours ?? ""));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const body = { code, name, kind, moduleNumber, hours: hours ? Number(hours) : undefined };
      const data = unit
        ? await api<{ message: string }>(`/units/${unit.id}`, { method: "PATCH", body })
        : await api<{ message: string }>("/units", { method: "POST", body: { ...body, programmeId: programme.id } });
      onSaved(data.message);
    } catch (err) {
      setError(errorText(err, "Could not save the unit."));
      setSaving(false);
    }
  };

  return (
    <form className="portal-card portal-form portal-form--grid" onSubmit={handleSubmit}>
      <h3>{unit ? "Edit unit" : "New unit"}</h3>
      <label className="portal-field">
        Unit code
        <input value={code} onChange={(e) => setCode(e.target.value)} maxLength={40} required />
      </label>
      <label className="portal-field">
        Name
        <input value={name} onChange={(e) => setName(e.target.value)} required />
      </label>
      <label className="portal-field">
        Type
        <select value={kind} onChange={(e) => setKind(e.target.value as UnitKind)}>
          {unitKinds.map((k) => (
            <option key={k.value} value={k.value}>{k.label}</option>
          ))}
        </select>
      </label>
      <label className="portal-field">
        Module
        <select value={moduleNumber} onChange={(e) => setModuleNumber(Number(e.target.value))}>
          {programme.modules.map((_, i) => (
            <option key={i} value={i + 1}>{moduleName(programme.modules, i + 1)}</option>
          ))}
        </select>
      </label>
      <label className="portal-field">
        Hours (optional)
        <input type="number" min={1} max={5000} value={hours} onChange={(e) => setHours(e.target.value)} />
      </label>
      {error && <p className="portal-error portal-form__note" role="alert">{error}</p>}
      <div className="portal-form__actions">
        <button className="portal-button" type="submit" disabled={saving}>
          {saving ? "Saving…" : unit ? "Save changes" : "Add unit"}
        </button>
        <button className="portal-button portal-button--light" type="button" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
};

export default UnitForm;
